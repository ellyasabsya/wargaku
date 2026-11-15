<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LetterAuditLog;
use App\Models\LetterTemplate;
use App\Models\LetterTemplateVersion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LetterTemplateController extends Controller
{
    // Data RT dan surat yang disediakan sistem, selain field isian warga.
    private const RESERVED = [
        'nomor_surat', 'tanggal_surat', 'rt', 'rw', 'kelurahan', 'kecamatan',
        'kota', 'provinsi', 'alamat_rt', 'penandatangan', 'jabatan_penandatangan',
    ];

    private function tenantGuard(Request $request): void
    {
        abort_if((int) $request->user()->tenant_id <= 0, 403, 'Akun belum terhubung dengan organisasi.');
    }

    private function audit(Request $request, string $action, string $type, int $id, array $meta = []): void
    {
        LetterAuditLog::create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'subject_type' => $type,
            'subject_id' => $id,
            'meta' => $meta,
        ]);
    }

    private function versionRules(): array
    {
        return [
            'schema' => 'required|array',
            'schema.fields' => 'required|array|min:1|max:50',
            'schema.fields.*.key' => ['required', 'string', 'regex:/^[a-z][a-z0-9_]{0,39}$/', 'distinct'],
            'schema.fields.*.label' => 'required|string|max:120',
            'schema.fields.*.type' => 'required|in:text,textarea,date,select,radio,checkbox,file',
            'schema.fields.*.required' => 'nullable|boolean',
            'schema.fields.*.options' => 'nullable|array|max:30',
            'schema.fields.*.options.*' => 'string|max:100',
            'layout' => 'required|array',
            'layout.blocks' => 'required|array|min:1|max:60',
            'layout.blocks.*.type' => 'required|in:kop,title,paragraph,fields_table,signature',
            'layout.blocks.*.text' => 'nullable|string|max:5000',
            'number_format' => 'nullable|string|max:100',
        ];
    }

    private function assertChoiceOptions(array $data): void
    {
        foreach ($data['schema']['fields'] as $i => $field) {
            if (in_array($field['type'], ['select', 'radio'], true) && empty($field['options'])) {
                throw ValidationException::withMessages([
                    "schema.fields.$i.options" => ['Pilihan wajib diisi untuk tipe select/radio.'],
                ]);
            }
        }
    }

    private function unknownPlaceholders(LetterTemplateVersion $version): array
    {
        $known = array_merge(self::RESERVED, array_column($version->schema['fields'] ?? [], 'key'));
        $unknown = [];

        foreach ($version->layout['blocks'] ?? [] as $block) {
            preg_match_all('/\{\{\s*([a-z0-9_]+)\s*\}\}/i', (string) ($block['text'] ?? ''), $m);
            foreach ($m[1] as $key) {
                if (! in_array($key, $known, true)) {
                    $unknown[$key] = true;
                }
            }
        }

        return array_keys($unknown);
    }

    public function index(Request $request)
    {
        $this->tenantGuard($request);

        return response()->json([
            'data' => LetterTemplate::with('versions:id,letter_template_id,version,status')->latest()->get(),
        ]);
    }

    public function show(Request $request, int $id)
    {
        $this->tenantGuard($request);

        return response()->json(LetterTemplate::with('versions')->findOrFail($id));
    }

    public function store(Request $request)
    {
        $this->tenantGuard($request);

        $data = $request->validate(array_merge($this->versionRules(), [
            'name' => 'required|string|max:150',
            'letter_type' => 'nullable|string|max:100',
        ]));
        $this->assertChoiceOptions($data);

        $template = DB::transaction(function () use ($request, $data) {
            $template = LetterTemplate::create([
                'name' => $data['name'],
                'letter_type' => $data['letter_type'] ?? null,
                'status' => 'draft',
            ]);

            $version = LetterTemplateVersion::create([
                'letter_template_id' => $template->id,
                'version' => 1,
                'status' => 'draft',
                'schema' => $data['schema'],
                'layout' => $data['layout'],
                'number_format' => $data['number_format'] ?? '{no}/RT{rt}/RW{rw}/{bulan_romawi}/{tahun}',
                'created_by' => $request->user()->id,
            ]);

            $this->audit($request, 'template.created', 'letter_template', $template->id, ['version' => $version->id]);

            return $template->load('versions');
        });

        return response()->json($template, 201);
    }

    public function storeVersion(Request $request, int $id)
    {
        $this->tenantGuard($request);
        $template = LetterTemplate::findOrFail($id);

        $data = $request->validate($this->versionRules());
        $this->assertChoiceOptions($data);

        $version = DB::transaction(function () use ($request, $template, $data) {
            $next = (int) LetterTemplateVersion::where('letter_template_id', $template->id)->max('version') + 1;

            $version = LetterTemplateVersion::create([
                'letter_template_id' => $template->id,
                'version' => $next,
                'status' => 'draft',
                'schema' => $data['schema'],
                'layout' => $data['layout'],
                'number_format' => $data['number_format'] ?? '{no}/RT{rt}/RW{rw}/{bulan_romawi}/{tahun}',
                'created_by' => $request->user()->id,
            ]);

            $this->audit($request, 'version.created', 'letter_template_version', $version->id, ['version' => $next]);

            return $version;
        });

        return response()->json($version, 201);
    }

    public function updateVersion(Request $request, int $id, int $versionId)
    {
        $this->tenantGuard($request);
        $version = LetterTemplateVersion::where('letter_template_id', $id)->findOrFail($versionId);

        if ($version->status === 'approved') {
            return response()->json(['message' => 'Versi yang sudah disetujui tidak dapat diubah. Buat versi baru.'], 409);
        }

        $data = $request->validate($this->versionRules());
        $this->assertChoiceOptions($data);

        $version->update([
            'schema' => $data['schema'],
            'layout' => $data['layout'],
            'number_format' => $data['number_format'] ?? $version->number_format,
        ]);
        $this->audit($request, 'version.updated', 'letter_template_version', $version->id);

        return response()->json($version->fresh());
    }

    public function approveVersion(Request $request, int $id, int $versionId)
    {
        $this->tenantGuard($request);
        $template = LetterTemplate::findOrFail($id);
        $version = LetterTemplateVersion::where('letter_template_id', $id)->findOrFail($versionId);

        if ($version->status === 'approved') {
            return response()->json(['message' => 'Versi ini sudah disetujui.'], 409);
        }

        $unknown = $this->unknownPlaceholders($version);
        if ($unknown) {
            throw ValidationException::withMessages([
                'layout' => ['Placeholder tidak dikenal: {{' . implode('}}, {{', $unknown) . '}}'],
            ]);
        }

        DB::transaction(function () use ($request, $template, $version) {
            $version->update([
                'status' => 'approved',
                'approved_at' => now(),
                'approved_by' => $request->user()->id,
            ]);
            $template->update(['status' => 'active', 'active_version_id' => $version->id]);
            $this->audit($request, 'version.approved', 'letter_template_version', $version->id, ['template' => $template->id]);
        });

        return response()->json($template->fresh('versions'));
    }

    public function archive(Request $request, int $id)
    {
        $this->tenantGuard($request);
        $template = LetterTemplate::findOrFail($id);

        $template->update(['status' => 'archived']);
        $this->audit($request, 'template.archived', 'letter_template', $template->id);

        return response()->json($template);
    }
}

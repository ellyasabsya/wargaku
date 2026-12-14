<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LetterAuditLog;
use App\Models\LetterTemplate;
use App\Models\LetterTemplateVersion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use App\Services\GeminiLetterScanner;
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

        // RT yang belum punya template sama sekali mendapat template standar.
        if (! LetterTemplate::exists()) {
            app(\App\Services\DefaultLetterTemplate::class)->ensureFor((int) $request->user()->tenant_id, $request->user()->id);
        }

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
                'letter_type' => in_array($data['letter_type'] ?? null, LetterTemplate::BUILTIN_TYPES, true) ? null : ($data['letter_type'] ?? null),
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

    public function scan(Request $request, GeminiLetterScanner $scanner)
    {
        $this->tenantGuard($request);

        $tenantId = (int) $request->user()->tenant_id;
        $entitlements = app(\App\Services\EntitlementService::class);

        // Reservasi dulu; menolak bila paket tidak memuat fitur atau kuota bulan ini habis.
                // Scan ulang dengan nomor yang sama (misalnya setelah halaman dimuat ulang) memakai hasil
        // yang sudah ada dan tidak memotong kuota lagi.
        $scanId = preg_replace('/[^A-Za-z0-9_-]/', '', substr((string) $request->input('scan_id', ''), 0, 64));
        $kunciHasil = $scanId !== '' ? 'scan-hasil:surat:' . (int) $request->user()->tenant_id . ':' . $scanId : null;
        if ($kunciHasil) {
            $tersimpan = \Illuminate\Support\Facades\Cache::get($kunciHasil);
            if ($tersimpan) {
                return response()->json($tersimpan);
            }
            if (! \Illuminate\Support\Facades\Cache::add($kunciHasil . ':proses', 1, 150)) {
                return response()->json(['message' => 'Scan sedang diproses.', 'status' => 'processing'], 202);
            }
            register_shutdown_function(fn () => \Illuminate\Support\Facades\Cache::forget($kunciHasil . ':proses'));
        }

        $quota = $entitlements->reserveUse($tenantId, 'scan_template');

        try {
            $response = $this->runScan($request, $scanner);
        } catch (\Throwable $e) {
            $entitlements->releaseUse($tenantId, 'scan_template');
            throw $e;
        }

        // Scan yang gagal atau ditolak tidak memakan kuota.
        if ($response->getStatusCode() >= 400) {
            $entitlements->releaseUse($tenantId, 'scan_template');

            return $response;
        }

        $payload = $response->getData(true);
        $payload['quota'] = $quota;
        if ($kunciHasil) {
            \Illuminate\Support\Facades\Cache::put($kunciHasil, $payload, 3600);
        }

        return response()->json($payload);
    }

    private function runScan(Request $request, GeminiLetterScanner $scanner)
    {
        $this->tenantGuard($request);
        $request->validate(['file' => 'required|file|mimes:jpg,jpeg,png,pdf|max:5120']);

        $limiterKey = 'scan-template:' . $request->user()->tenant_id;
        if (RateLimiter::tooManyAttempts($limiterKey, 10)) {
            return response()->json(['message' => 'Batas scan per jam tercapai. Coba lagi nanti.'], 429);
        }
        RateLimiter::hit($limiterKey, 3600);

        try {
            $result = $scanner->scan($request->file('file'));
        } catch (\Throwable $e) {
            Log::warning('Scan template gagal: ' . $e->getMessage());

            return response()->json(['message' => 'Surat tidak dapat dibaca saat ini. Coba lagi atau buat manual.'], 502);
        }

        $fields = $result['schema']['fields'] ?? [];
        $result['schema']['fields'] = array_values(array_filter(
            is_array($fields) ? $fields : [],
            fn ($f) => is_array($f) && ! in_array($f['key'] ?? '', self::RESERVED, true)
        ));

        $validator = Validator::make($result, $this->versionRules());
        if ($validator->fails()) {
            return response()->json([
                'message' => 'Hasil baca tidak sesuai aturan template. Coba foto yang lebih jelas atau buat manual.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $this->assertChoiceOptions($data);

        $known = array_merge(self::RESERVED, array_column($data['schema']['fields'], 'key'));
        $unknown = [];
        foreach ($data['layout']['blocks'] as $block) {
            preg_match_all('/\{\{\s*([a-z0-9_]+)\s*\}\}/i', (string) ($block['text'] ?? ''), $m);
            foreach ($m[1] as $key) {
                if (! in_array($key, $known, true)) {
                    $unknown[$key] = true;
                }
            }
        }

        return response()->json([
            'name' => is_string($result['name'] ?? null) ? mb_substr($result['name'], 0, 150) : null,
            'schema' => $data['schema'],
            'layout' => $data['layout'],
            'warnings' => array_keys($unknown),
        ]);
    }

    public function setActive(Request $request, int $id)
    {
        $this->tenantGuard($request);
        $request->validate(['active' => 'required|boolean']);
        $template = LetterTemplate::findOrFail($id);
        $on = $request->boolean('active');
        abort_if($on && ! $template->active_version_id, 422, 'Setujui template ini dulu sebelum dicentang.');

        $template->update(['status' => $on ? 'active' : ($template->active_version_id ? 'archived' : 'draft')]);
        $this->audit($request, $on ? 'template.activated' : 'template.archived', 'letter_template', $template->id);

        return response()->json($template);
    }

    public function destroy(Request $request, int $id)
    {
        $this->tenantGuard($request);
        $template = LetterTemplate::findOrFail($id);
        abort_if($template->is_builtin, 403, 'Surat bawaan sistem tidak bisa dihapus.');
        abort_if(
            \App\Models\LetterSubmission::withoutGlobalScopes()->where('letter_template_id', $template->id)->exists(),
            409,
            'Surat ini sudah pernah diajukan warga, jadi tidak bisa dihapus. Hilangkan centangnya saja.'
        );

        DB::transaction(function () use ($request, $template) {
            DB::table('letter_template_versions')->where('letter_template_id', $template->id)->delete();
            $this->audit($request, 'template.deleted', 'letter_template', $template->id, ['name' => $template->name]);
            $template->delete();
        });

        return response()->json(['message' => 'Surat dihapus.']);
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

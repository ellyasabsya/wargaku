<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LetterSubmission;
use App\Models\LetterSubmissionFile;
use App\Models\LetterTemplate;
use App\Models\LetterTemplateVersion;
use App\Models\Tenant;
use App\Models\TenantInvite;
use App\Support\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PublicLetterController extends Controller
{
    // Tenant ditentukan dari token, lalu konteks selalu direset.
    private function inTenant(int $tenantId, \Closure $fn)
    {
        $context = app(TenantContext::class);
        $context->setTenant($tenantId);

        try {
            return $fn();
        } finally {
            $context->reset();
        }
    }

    private function resolveInvite(string $token): TenantInvite
    {
        $invite = TenantInvite::withoutGlobalScope('tenant')->active()->where('token', $token)->first();
        abort_if(! $invite, 404, 'Tautan tidak valid atau sudah tidak berlaku.');

        $tenant = Tenant::find($invite->tenant_id);
        abort_if(! $tenant || $tenant->status !== 'active', 404, 'Tautan tidak valid atau sudah tidak berlaku.');

        // RT tanpa fitur surat_template di paketnya tidak boleh menerima pengajuan.
        $entitlements = app(\App\Services\EntitlementService::class)->forTenant($tenant->id);
        abort_if(! isset($entitlements['surat_template']), 404, 'Tautan tidak valid atau sudah tidak berlaku.');

        return $invite;
    }

    private function json(array $payload, int $status = 200)
    {
        return response()->json($payload, $status)
            ->header('X-Robots-Tag', 'noindex, nofollow')
            ->header('Cache-Control', 'no-store');
    }

    private function activeTemplates()
    {
        return LetterTemplate::where('status', 'active')->whereNotNull('active_version_id');
    }

    public function form(string $token)
    {
        $invite = $this->resolveInvite($token);
        $tenant = Tenant::findOrFail($invite->tenant_id);

        return $this->inTenant($tenant->id, function () use ($tenant) {
            $templates = $this->activeTemplates()->get()->map(function ($template) {
                $version = LetterTemplateVersion::find($template->active_version_id);
                if (! $version) {
                    return null;
                }

                return [
                    'id' => $template->id,
                    'name' => $template->name,
                    'letter_type' => $template->letter_type,
                    'fields' => array_map(
                        fn ($f) => Arr::only($f, ['key', 'label', 'type', 'required', 'options']),
                        $version->schema['fields'] ?? []
                    ),
                ];
            })->filter()->values();

            return $this->json([
                'tenant' => [
                    'name' => $tenant->name,
                    'rt_number' => $tenant->rt_number,
                    'rw_number' => $tenant->rw_number,
                ],
                'templates' => $templates,
            ]);
        });
    }

    public function submit(Request $request, string $token)
    {
        $invite = $this->resolveInvite($token);
        $request->validate(['template_id' => 'required|integer']);

        return $this->inTenant($invite->tenant_id, function () use ($request, $invite) {
            $template = $this->activeTemplates()->find($request->input('template_id'));
            $version = $template ? LetterTemplateVersion::find($template->active_version_id) : null;

            if (! $template || ! $version) {
                throw ValidationException::withMessages(['template_id' => ['Jenis surat tidak tersedia.']]);
            }

            $fields = $version->schema['fields'] ?? [];
            $rules = [];

            foreach ($fields as $field) {
                $key = $field['key'];
                $presence = ! empty($field['required']) ? 'required' : 'nullable';

                if ($field['type'] === 'file') {
                    $rules["files.$key"] = [$presence, 'file', 'mimes:pdf,jpg,jpeg,png', 'max:4096'];
                    continue;
                }

                $base = match ($field['type']) {
                    'textarea' => ['string', 'max:2000'],
                    'date' => ['date'],
                    'select', 'radio' => [Rule::in($field['options'] ?? [])],
                    'checkbox' => ['boolean'],
                    default => ['string', 'max:255'],
                };

                if ($key === 'nik') {
                    $base = ['string', 'digits:16'];
                }

                $rules["data.$key"] = array_merge([$presence], $base);
            }

            $validated = $request->validate($rules);
            $data = $validated['data'] ?? [];

            $submission = DB::transaction(function () use ($request, $template, $version, $fields, $data) {
                $submission = LetterSubmission::create([
                    'letter_template_id' => $template->id,
                    'letter_template_version_id' => $version->id,
                    'submission_number' => 'AJU-' . now()->format('ymd') . '-' . strtoupper(Str::random(5)),
                    'public_token' => Str::random(48),
                    'status' => 'diajukan',
                    'data' => $data,
                    'nik' => $data['nik'] ?? null,
                    'applicant_name' => $data['nama_lengkap'] ?? null,
                    'submitted_ip' => $request->ip(),
                ]);

                foreach ($fields as $field) {
                    if ($field['type'] !== 'file') {
                        continue;
                    }
                    $file = $request->file('files.' . $field['key']);
                    if (! $file) {
                        continue;
                    }

                    LetterSubmissionFile::create([
                        'letter_submission_id' => $submission->id,
                        'field_key' => $field['key'],
                        'original_name' => Str::limit(basename($file->getClientOriginalName()), 120, ''),
                        'path' => $file->store('letter-submissions/' . $submission->tenant_id . '/' . $submission->id, 'local'),
                        'mime' => $file->getMimeType(),
                        'size' => $file->getSize(),
                    ]);
                }

                return $submission;
            });

            $base = rtrim((string) env('FRONTEND_URL', config('app.url')), '/');

            return $this->json([
                'submission_number' => $submission->submission_number,
                'status' => $submission->status,
                'public_token' => $submission->public_token,
                'status_url' => $base . '/surat/status/' . $submission->public_token,
            ], 201);
        });
    }

    public function status(string $publicToken)
    {
        $submission = LetterSubmission::withoutGlobalScope('tenant')->where('public_token', $publicToken)->first();
        abort_if(! $submission, 404, 'Pengajuan tidak ditemukan.');

        return $this->inTenant($submission->tenant_id, function () use ($submission) {
            $template = LetterTemplate::find($submission->letter_template_id);
            $tenant = Tenant::find($submission->tenant_id);
            $showNote = in_array($submission->status, ['perlu_perbaikan', 'ditolak'], true);

            // Sengaja tanpa NIK, alamat, dan isi formulir.
            return $this->json([
                'submission_number' => $submission->submission_number,
                'status' => $submission->status,
                'letter_name' => $template?->name,
                'tenant_name' => $tenant?->name,
                'note' => $showNote ? $submission->review_note : null,
                'submitted_at' => $submission->created_at,
            ]);
        });
    }
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LetterSubmission;
use App\Models\LetterTemplate;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;

class PublicLetterDocumentController extends Controller
{
    private const MAX_ATTEMPTS = 5;
    private const DECAY_SECONDS = 900;

    public function download(Request $request, string $publicToken)
    {
        $data = $request->validate(['nik' => 'required|digits:16']);

        $key = 'letter-dl:' . hash('sha256', $publicToken);
        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            return response()->json([
                'message' => 'Terlalu banyak percobaan. Coba lagi nanti.',
                'retry_after' => RateLimiter::availableIn($key),
            ], 429);
        }

        $s = LetterSubmission::withoutGlobalScope('tenant')->where('public_token', $publicToken)->first();

        $ok = $s
            && $s->status === 'disetujui'
            && $s->pdf_path
            && $s->nik
            && hash_equals((string) $s->nik, $data['nik']);

        // Pesan sama untuk semua kegagalan supaya tidak bisa dipakai menebak.
        if (! $ok || ! Storage::disk('local')->exists($s->pdf_path)) {
            RateLimiter::hit($key, self::DECAY_SECONDS);

            return response()->json(['message' => 'Dokumen tidak ditemukan atau NIK tidak cocok.'], 404);
        }

        RateLimiter::clear($key);

        return response(Storage::disk('local')->get($s->pdf_path), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="surat-' . $s->submission_number . '.pdf"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function verify(string $code)
    {
        $s = LetterSubmission::withoutGlobalScope('tenant')
            ->where('verification_code', strtoupper($code))
            ->where('status', 'disetujui')
            ->first();
        abort_if(! $s, 404, 'Kode verifikasi tidak ditemukan.');

        $template = LetterTemplate::withoutGlobalScope('tenant')->find($s->letter_template_id);
        $tenant = Tenant::find($s->tenant_id);

        // Tanpa NIK dan isi formulir.
        return response()->json([
            'valid' => true,
            'letter_number' => $s->letter_number,
            'letter_name' => $template?->name,
            'tenant_name' => $tenant?->name,
            'rt_number' => $tenant?->rt_number,
            'rw_number' => $tenant?->rw_number,
            'approved_at' => $s->approved_at,
            'applicant_name' => $this->mask((string) $s->applicant_name),
        ]);
    }

    private function mask(string $name): string
    {
        $words = preg_split('/\s+/u', trim($name), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return implode(' ', array_map(
            fn ($w) => mb_substr($w, 0, 1) . str_repeat('*', max(mb_strlen($w) - 1, 0)),
            $words
        ));
    }
}

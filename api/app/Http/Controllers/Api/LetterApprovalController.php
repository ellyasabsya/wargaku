<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LetterAuditLog;
use App\Models\LetterSubmission;
use App\Models\LetterTemplateVersion;
use App\Models\Tenant;
use App\Services\LetterRenderer;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class LetterApprovalController extends Controller
{
    private const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

    private function guard(Request $request): void
    {
        abort_if((int) $request->user()->tenant_id <= 0, 403, 'Akun belum terhubung dengan organisasi.');
    }

    // Penghitung per RT dan tahun, dikunci supaya tidak ada nomor ganda.
    private function nextNumber(Tenant $tenant, LetterTemplateVersion $version, Carbon $now): string
    {
        $key = ['tenant_id' => $tenant->id, 'year' => $now->year];

        DB::table('letter_counters')->insertOrIgnore($key + [
            'last_number' => 0, 'created_at' => $now, 'updated_at' => $now,
        ]);

        $row = DB::table('letter_counters')->where($key)->lockForUpdate()->first();
        $next = $row->last_number + 1;
        DB::table('letter_counters')->where($key)->update(['last_number' => $next, 'updated_at' => $now]);

        return $this->formatNumber($tenant, $version, $now, (int) $next);
    }

    private function formatNumber(Tenant $tenant, LetterTemplateVersion $version, Carbon $now, int $n): string
    {
        $format = $version->number_format ?: '{no}/RT{rt}/RW{rw}/{bulan_romawi}/{tahun}';

        return strtr($format, [
            '{no}' => str_pad((string) $n, 3, '0', STR_PAD_LEFT),
            '{rt}' => $tenant->rt_number ?: '-',
            '{rw}' => $tenant->rw_number ?: '-',
            '{bulan_romawi}' => self::ROMAN[$now->month],
            '{bulan}' => $now->format('m'),
            '{tahun}' => (string) $now->year,
        ]);
    }

    private function newCode(): string
    {
        do {
            $code = strtoupper(Str::random(12));
        } while (LetterSubmission::withoutGlobalScope('tenant')->where('verification_code', $code)->exists());

        return $code;
    }

    public function approve(Request $request, int $id, LetterRenderer $renderer)
    {
        $this->guard($request);

        LetterSubmission::findOrFail($id); // 404 untuk RT lain
        $tenant = Tenant::findOrFail($request->user()->tenant_id);

        // Surat resmi tidak boleh terbit dengan tanda tangan kosong.
        $missing = array_values(array_filter(LetterheadController::REQUIRED, fn ($f) => blank($tenant->{$f})));
        if ($missing) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'letterhead' => ['Lengkapi data kop dan penandatangan RT/RW dulu: ' . implode(', ', $missing)],
            ]);
        }

        $path = null;

        try {
            $submission = DB::transaction(function () use ($request, $id, $tenant, $renderer, &$path) {
                $s = LetterSubmission::lockForUpdate()->findOrFail($id);

                if ($s->status !== 'diproses') {
                    abort(409, 'Hanya pengajuan berstatus diproses yang bisa disetujui.');
                }

                $version = LetterTemplateVersion::findOrFail($s->letter_template_version_id);
                $now = now();
                $number = $this->nextNumber($tenant, $version, $now);
                $code = $this->newCode();

                $path = 'letters/' . $tenant->id . '/' . $s->id . '.pdf';
                Storage::disk('local')->put($path, $renderer->pdf($s, $version, $tenant, $number, $code, $now));

                $s->update([
                    'status' => 'disetujui',
                    'review_note' => null,
                    'letter_number' => $number,
                    'verification_code' => $code,
                    'approved_at' => $now,
                    'approved_by' => $request->user()->id,
                    'pdf_path' => $path,
                ]);

                LetterAuditLog::create([
                    'user_id' => $request->user()->id,
                    'action' => 'submission.approved',
                    'subject_type' => 'letter_submission',
                    'subject_id' => $s->id,
                    'meta' => ['letter_number' => $number],
                ]);

                return $s;
            });
        } catch (\Throwable $e) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }
            throw $e;
        }

        return response()->json($submission->fresh());
    }

    // Pratinjau surat sebelum terbit: dirender dengan renderer yang sama, tidak disimpan,
    // dan tidak memakai nomor urut (nomor di pratinjau hanya perkiraan).
    public function preview(Request $request, int $id, LetterRenderer $renderer)
    {
        $this->guard($request);

        $s = LetterSubmission::findOrFail($id);
        abort_unless($s->status === 'diproses', 409, 'Pratinjau hanya tersedia untuk pengajuan berstatus diproses.');

        $tenant = Tenant::findOrFail($request->user()->tenant_id);
        $version = LetterTemplateVersion::findOrFail($s->letter_template_version_id);
        $now = now();

        $last = (int) DB::table('letter_counters')
            ->where(['tenant_id' => $tenant->id, 'year' => $now->year])
            ->value('last_number');
        $number = $this->formatNumber($tenant, $version, $now, $last + 1);

        return response($renderer->pdf($s, $version, $tenant, $number, 'PRATINJAU', $now), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="pratinjau-' . $s->submission_number . '.pdf"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function pdf(Request $request, int $id)
    {
        $this->guard($request);

        $s = LetterSubmission::findOrFail($id);
        abort_unless($s->pdf_path && Storage::disk('local')->exists($s->pdf_path), 404, 'Surat belum terbit.');

        return Storage::disk('local')->download($s->pdf_path, 'surat-' . $s->submission_number . '.pdf', [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}

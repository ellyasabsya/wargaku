<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Household;
use App\Models\LetterAuditLog;
use App\Models\LetterSubmission;
use App\Models\LetterSubmissionFile;
use App\Models\LetterTemplate;
use App\Models\LetterTemplateVersion;
use App\Models\Resident;
use App\Support\Paged;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class LetterSubmissionController extends Controller
{
    private function guard(Request $request): void
    {
        abort_if((int) $request->user()->tenant_id <= 0, 403, 'Akun belum terhubung dengan organisasi.');
    }

    private function audit(Request $request, string $action, int $id, array $meta = []): void
    {
        LetterAuditLog::create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'subject_type' => 'letter_submission',
            'subject_id' => $id,
            'meta' => $meta,
        ]);
    }

    public function index(Request $request)
    {
        $this->guard($request);

        $query = LetterSubmission::query()->with('template:id,name')->latest();

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($term = trim((string) $request->query('q'))) {
            $query->where(function ($w) use ($term) {
                $w->where('applicant_name', 'like', "%{$term}%")
                    ->orWhere('submission_number', 'like', "%{$term}%")
                    ->orWhere('nik', $term);
            });
        }

        return Paged::respond($query, $request);
    }

    public function stats(Request $request)
    {
        $this->guard($request);

        $start = now()->startOfMonth();
        $prevStart = $start->copy()->subMonthNoOverflow();

        $byStatus = LetterSubmission::select('status', DB::raw('COUNT(*) as c'))
            ->groupBy('status')->pluck('c', 'status')->map(fn ($v) => (int) $v);

        $thisMonth = LetterSubmission::where('created_at', '>=', $start)->count();
        $lastMonth = LetterSubmission::where('created_at', '>=', $prevStart)->where('created_at', '<', $start)->count();
        $approvedMonth = LetterSubmission::where('status', 'disetujui')->where('approved_at', '>=', $start)->count();
        $rejectedMonth = LetterSubmission::where('status', 'ditolak')->where('updated_at', '>=', $start)->count();

        $done = LetterSubmission::whereNotNull('approved_at')
            ->where('approved_at', '>=', now()->subDays(90))->get(['created_at', 'approved_at']);
        $avgHours = $done->isEmpty() ? null : round(
            $done->avg(fn ($r) => ($r->approved_at->timestamp - $r->created_at->timestamp) / 3600), 1
        );

        $top = LetterSubmission::where('created_at', '>=', $start)->whereNotNull('letter_template_id')
            ->select('letter_template_id', DB::raw('COUNT(*) as c'))
            ->groupBy('letter_template_id')->orderByDesc('c')->first();
        $topName = $top ? LetterTemplate::find($top->letter_template_id)?->name : null;

        $total = (int) $byStatus->sum();
        $pending = $total
            - (int) ($byStatus['disetujui'] ?? 0)
            - (int) ($byStatus['ditolak'] ?? 0)
            - (int) ($byStatus['perlu_perbaikan'] ?? 0);

        return response()->json([
            'total' => $total,
            'by_status' => $byStatus,
            'pending' => $pending,
            'this_month' => $thisMonth,
            'last_month' => $lastMonth,
            'approved_month' => $approvedMonth,
            'rejected_month' => $rejectedMonth,
            'avg_hours' => $avgHours,
            'top_template' => $top ? ['name' => $topName ?: 'Tanpa jenis', 'count' => (int) $top->c] : null,
        ]);
    }

    public function show(Request $request, int $id)
    {
        $this->guard($request);

        $submission = LetterSubmission::with('files')->findOrFail($id);
        $template = LetterTemplate::find($submission->letter_template_id);
        $version = LetterTemplateVersion::find($submission->letter_template_version_id);
        $resident = $submission->nik ? Resident::where('nik', $submission->nik)->first() : null;

        $nikMatch = ['status' => 'tidak_ditemukan'];
        if ($resident) {
            $nikMatch = [
                'status' => 'cocok',
                'resident_id' => $resident->id,
                'name' => $resident->name,
                'resident_status' => $resident->resident_status ?: 'Aktif',
                'warning' => in_array($resident->resident_status, ['Pindah', 'Meninggal Dunia'], true)
                    ? 'Warga ini berstatus ' . $resident->resident_status . ' di Data Warga.' : null,
                'name_matches' => $submission->applicant_name
                    && mb_strtolower(trim($resident->name)) === mb_strtolower(trim($submission->applicant_name)),
            ];
        }

        return response()->json([
            'submission' => $submission,
            'template' => $template ? ['id' => $template->id, 'name' => $template->name, 'letter_type' => $template->letter_type] : null,
            'fields' => $version->schema['fields'] ?? [],
            'nik_match' => $nikMatch,
        ]);
    }

    public function review(Request $request, int $id)
    {
        $this->guard($request);

        $data = $request->validate([
            'action' => 'required|in:proses,perbaikan,tolak',
            'note' => 'nullable|string|max:1000',
        ]);

        if (in_array($data['action'], ['perbaikan', 'tolak'], true) && blank($data['note'] ?? null)) {
            throw ValidationException::withMessages(['note' => ['Alasan wajib diisi.']]);
        }

        $submission = LetterSubmission::findOrFail($id);

        if (in_array($submission->status, ['disetujui', 'ditolak'], true)) {
            return response()->json(['message' => 'Pengajuan ini sudah selesai diproses.'], 409);
        }

        $newStatus = match ($data['action']) {
            'proses' => 'diproses',
            'perbaikan' => 'perlu_perbaikan',
            'tolak' => 'ditolak',
        };

        DB::transaction(function () use ($request, $submission, $newStatus, $data) {
            $submission->update([
                'status' => $newStatus,
                'review_note' => $data['action'] === 'proses' ? null : $data['note'],
            ]);
            $this->audit($request, 'submission.' . $data['action'], $submission->id, ['status' => $newStatus]);
        });

        return response()->json($submission->fresh());
    }

    public function file(Request $request, int $id, int $fileId)
    {
        $this->guard($request);

        $file = LetterSubmissionFile::where('letter_submission_id', $id)->findOrFail($fileId);
        abort_unless(Storage::disk('local')->exists($file->path), 404, 'Berkas tidak ditemukan.');

        return Storage::disk('local')->download($file->path, $file->original_name, [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function saveResident(Request $request, int $id)
    {
        $this->guard($request);

        $data = $request->validate([
            'household_id' => 'required|integer',
            'relation' => 'nullable|string|max:50',
        ]);

        $submission = LetterSubmission::findOrFail($id);

        if (! $submission->nik) {
            throw ValidationException::withMessages(['nik' => ['Pengajuan ini tidak memiliki NIK.']]);
        }
        if ($submission->resident_id) {
            return response()->json(['message' => 'Pemohon sudah tersimpan di Data Warga.'], 409);
        }

        Household::findOrFail($data['household_id']);

        if (Resident::where('nik', $submission->nik)->exists()) {
            return response()->json(['message' => 'NIK sudah terdaftar di Data Warga.'], 409);
        }

        $resident = DB::transaction(function () use ($request, $submission, $data) {
            $resident = Resident::create([
                'household_id' => $data['household_id'],
                'nik' => $submission->nik,
                'name' => $submission->applicant_name ?: 'Tanpa nama',
                'relation' => $data['relation'] ?? 'anggota',
            ]);
            $submission->update(['resident_id' => $resident->id]);
            $this->audit($request, 'submission.resident_saved', $submission->id, ['resident_id' => $resident->id]);

            return $resident;
        });

        return response()->json($resident, 201);
    }
}

<?php

namespace App\Services\Kas;

use App\Models\CashHandover;
use App\Models\CashPayment;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CashHandoverService
{
    /**
     * Serahkan seluruh pembayaran sah milik petugas yang belum diserahkan.
     * Nominal "seharusnya" dihitung server, bukan dari request.
     *
     * @return array{0:CashHandover, 1:bool} [serah terima, true bila ulangan client_uuid]
     */
    public function submit(User $actor, int $handedAmount, ?string $note, string $uuid): array
    {
        $existing = CashHandover::where('client_uuid', $uuid)->first();
        if ($existing) {
            return $this->replay($actor, $existing);
        }

        try {
            $handover = DB::transaction(function () use ($actor, $handedAmount, $note, $uuid) {
                $payments = CashPayment::where('received_by', $actor->id)
                    ->whereNull('voided_at')
                    ->whereNull('cash_handover_id')
                    ->lockForUpdate()
                    ->get();

                if ($payments->isEmpty()) {
                    abort(422, 'Tidak ada pembayaran yang perlu diserahkan.');
                }

                $expected = (int) $payments->sum('amount');
                $difference = $handedAmount - $expected;

                if ($difference !== 0 && trim((string) $note) === '') {
                    throw ValidationException::withMessages([
                        'note' => ['Jumlah yang diserahkan berbeda dari yang seharusnya. Jelaskan di catatan.'],
                    ]);
                }

                $handover = CashHandover::create([
                    'collector_id' => $actor->id,
                    'expected_amount' => $expected,
                    'handed_amount' => $handedAmount,
                    'difference' => $difference,
                    'status' => CashHandover::SUBMITTED,
                    'note' => $note,
                    'client_uuid' => $uuid,
                    'handed_at' => now(),
                ]);

                CashPayment::whereIn('id', $payments->pluck('id')->all())
                    ->update(['cash_handover_id' => $handover->id]);

                CashAudit::log($actor, 'handover.submitted', $handover, [
                    'expected' => $expected,
                    'handed' => $handedAmount,
                    'difference' => $difference,
                    'payments' => $payments->count(),
                ]);

                return $handover;
            });
        } catch (UniqueConstraintViolationException $e) {
            return $this->replay($actor, CashHandover::where('client_uuid', $uuid)->firstOrFail());
        }

        return [$handover, false];
    }

    public function verify(User $actor, int $id, ?string $reviewNote): CashHandover
    {
        return DB::transaction(function () use ($actor, $id, $reviewNote) {
            $h = $this->lockForReview($actor, $id);

            if ($h->difference !== 0 && trim((string) $reviewNote) === '') {
                throw ValidationException::withMessages([
                    'review_note' => ['Ada selisih. Isi catatan pemeriksaan sebelum memverifikasi.'],
                ]);
            }

            $h->update([
                'status' => CashHandover::VERIFIED,
                'verified_by' => $actor->id,
                'reviewed_at' => now(),
                'review_note' => $reviewNote,
            ]);

            CashAudit::log($actor, 'handover.verified', $h, [
                'difference' => $h->difference,
                'review_note' => $reviewNote,
            ]);

            return $h;
        });
    }

    /** Menolak melepas pembayaran dari serah terima, sehingga bisa diserahkan ulang atau dibatalkan. */
    public function reject(User $actor, int $id, string $reviewNote): CashHandover
    {
        return DB::transaction(function () use ($actor, $id, $reviewNote) {
            $h = $this->lockForReview($actor, $id);

            $h->update([
                'status' => CashHandover::REJECTED,
                'verified_by' => $actor->id,
                'reviewed_at' => now(),
                'review_note' => $reviewNote,
            ]);

            CashPayment::where('cash_handover_id', $h->id)->update(['cash_handover_id' => null]);

            CashAudit::log($actor, 'handover.rejected', $h, ['review_note' => $reviewNote]);

            return $h;
        });
    }

    private function lockForReview(User $actor, int $id): CashHandover
    {
        $h = CashHandover::whereKey($id)->lockForUpdate()->firstOrFail();

        if ($h->collector_id === $actor->id) {
            abort(403, 'Anda tidak boleh memeriksa serah terima milik sendiri.');
        }
        if ($h->status !== CashHandover::SUBMITTED) {
            Conflict::raise('Serah terima ini sudah diperiksa.');
        }

        return $h;
    }

    private function replay(User $actor, CashHandover $existing): array
    {
        if ($existing->collector_id !== $actor->id) {
            Conflict::raise('ID transaksi ini sudah dipakai oleh pengguna lain.');
        }

        return [$existing, true];
    }
}

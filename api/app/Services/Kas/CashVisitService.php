<?php

namespace App\Services\Kas;

use App\Models\CashVisit;
use App\Models\Household;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class CashVisitService
{
    /**
     * Catat kunjungan "belum ditemui". Hanya catatan: tidak mengubah status tagihan.
     *
     * @return array{0:CashVisit, 1:bool}
     */
    public function record(User $actor, int $householdId, int $year, int $month, string $uuid, ?string $note): array
    {
        $existing = CashVisit::where('client_uuid', $uuid)->first();
        if ($existing) {
            return [$existing, true];
        }

        Household::findOrFail($householdId);

        try {
            $visit = DB::transaction(function () use ($actor, $householdId, $year, $month, $uuid, $note) {
                $visit = CashVisit::create([
                    'household_id' => $householdId,
                    'period_year' => $year,
                    'period_month' => $month,
                    'visited_by' => $actor->id,
                    'outcome' => 'not_met',
                    'note' => $note,
                    'client_uuid' => $uuid,
                    'visited_at' => now(),
                ]);

                CashAudit::log($actor, 'visit.recorded', $visit, [
                    'household_id' => $householdId,
                    'period' => sprintf('%04d-%02d', $year, $month),
                ]);

                return $visit;
            });
        } catch (UniqueConstraintViolationException $e) {
            return [CashVisit::where('client_uuid', $uuid)->firstOrFail(), true];
        }

        return [$visit, false];
    }
}

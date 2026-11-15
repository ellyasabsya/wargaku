<?php

namespace App\Services\Kas;

use App\Models\CashBill;
use App\Models\CashFund;
use App\Models\Household;
use App\Models\User;
use Illuminate\Support\Carbon;

class CashBillService
{
    /**
     * Terbitkan tagihan satu periode untuk semua KK dan semua iuran aktif.
     * Aman dipanggil berulang: tagihan yang sudah ada dilewati oleh constraint unik.
     *
     * @return array{created:int, funds:int, households:int}
     */
    public function generate(User $actor, int $year, int $month): array
    {
        $endOfMonth = Carbon::create($year, $month, 1)->endOfMonth()->toDateString();

        $funds = CashFund::where('is_active', true)
            ->where('starts_on', '<=', $endOfMonth)
            ->get();

        if ($funds->isEmpty()) {
            abort(422, 'Belum ada jenis iuran aktif untuk periode ini.');
        }

        $householdIds = Household::query()->pluck('id')->all();
        $now = now();
        $rows = [];

        foreach ($funds as $fund) {
            foreach ($householdIds as $householdId) {
                $rows[] = [
                    'tenant_id' => $actor->tenant_id,
                    'cash_fund_id' => $fund->id,
                    'household_id' => $householdId,
                    'period_year' => $year,
                    'period_month' => $month,
                    'amount' => $fund->amount,
                    'status' => CashBill::UNPAID,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        $created = 0;
        foreach (array_chunk($rows, 200) as $chunk) {
            $created += CashBill::insertOrIgnore($chunk);
        }

        CashAudit::log($actor, 'bill.generated', null, [
            'period' => sprintf('%04d-%02d', $year, $month),
            'created' => $created,
            'funds' => $funds->count(),
        ]);

        return ['created' => $created, 'funds' => $funds->count(), 'households' => count($householdIds)];
    }
}

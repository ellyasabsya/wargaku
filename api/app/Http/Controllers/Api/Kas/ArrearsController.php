<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashBill;
use App\Models\Household;
use App\Support\CashPeriod;
use App\Support\CashPresenter;
use Illuminate\Http\Request;

class ArrearsController extends Controller
{
    // Tunggakan = tagihan belum lunas dari bulan-bulan sebelum bulan berjalan.
    private function overdue()
    {
        [$year, $month] = CashPeriod::current();

        return CashBill::where('status', CashBill::UNPAID)
            ->whereRaw('(period_year * 12 + period_month) < ?', [CashPeriod::key($year, $month)]);
    }

    public function index(Request $request)
    {
        $v = $request->validate(['per_page' => ['nullable', 'integer', 'min:5', 'max:50']]);

        $summary = $this->overdue()
            ->selectRaw('COUNT(DISTINCT household_id) as households, COUNT(*) as bills, SUM(amount) as total')
            ->first();

        $page = $this->overdue()
            ->selectRaw('household_id, COUNT(DISTINCT (period_year * 12 + period_month)) as months, SUM(amount) as total, MIN(period_year * 12 + period_month) as oldest')
            ->groupBy('household_id')
            ->orderByDesc('total')
            ->orderBy('household_id')
            ->paginate((int) ($v['per_page'] ?? 20));

        $households = Household::whereIn('id', $page->getCollection()->pluck('household_id')->all())
            ->get(['id', 'head_name', 'address', 'kk_number'])
            ->keyBy('id');

        $rows = $page->getCollection()->map(function ($r) use ($households) {
            [$oy, $om] = CashPeriod::fromKey((int) $r->oldest);
            $h = $households->get($r->household_id);

            return [
                'household' => $h ? [
                    'id' => $h->id,
                    'head_name' => $h->head_name,
                    'address' => $h->address,
                    'kk_number' => $h->kk_number,
                ] : null,
                'months' => (int) $r->months,
                'total' => (int) $r->total,
                'oldest_period' => CashPeriod::label($oy, $om),
            ];
        })->values();

        return response()->json([
            'data' => $rows,
            'meta' => CashPresenter::meta($page),
            'summary' => [
                'households' => (int) $summary->households,
                'bills' => (int) $summary->bills,
                'total' => (int) $summary->total,
            ],
        ]);
    }

    public function show(int $household)
    {
        $h = Household::findOrFail($household);

        $bills = $this->overdue()
            ->with('fund:id,name')
            ->where('household_id', $h->id)
            ->orderBy('period_year')
            ->orderBy('period_month')
            ->get();

        return response()->json([
            'household' => [
                'id' => $h->id,
                'head_name' => $h->head_name,
                'address' => $h->address,
                'kk_number' => $h->kk_number,
            ],
            'months' => $bills->map(fn (CashBill $b) => $b->periodKey())->unique()->count(),
            'total' => (int) $bills->sum('amount'),
            'bills' => $bills->map(fn (CashBill $b) => [
                'id' => $b->id,
                'period' => $b->periodKey(),
                'fund' => $b->fund?->name,
                'amount' => $b->amount,
            ])->values(),
        ]);
    }
}

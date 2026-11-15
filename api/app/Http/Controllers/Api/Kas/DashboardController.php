<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashBill;
use App\Models\CashExpense;
use App\Models\CashHandover;
use App\Models\CashPayment;
use App\Support\CashPeriod;

class DashboardController extends Controller
{
    public function index()
    {
        [$year, $month] = CashPeriod::current();

        $income = (int) CashPayment::whereNull('voided_at')->sum('amount');
        $expense = (int) CashExpense::whereNull('voided_at')->sum('amount');
        $held = (int) CashPayment::whereNull('voided_at')->whereNull('cash_handover_id')->sum('amount');

        $pending = CashHandover::where('status', CashHandover::SUBMITTED);
        $verified = (int) CashHandover::where('status', CashHandover::VERIFIED)->sum('handed_amount');

        $monthBills = CashBill::where('period_year', $year)->where('period_month', $month)
            ->where('status', '!=', CashBill::VOID);
        $billed = (int) (clone $monthBills)->sum('amount');
        $collected = (int) (clone $monthBills)->where('status', CashBill::PAID)->sum('amount');

        $overdue = CashBill::where('status', CashBill::UNPAID)
            ->whereRaw('(period_year * 12 + period_month) < ?', [CashPeriod::key($year, $month)]);

        return response()->json([
            'income_total' => $income,
            'expense_total' => $expense,
            'balance' => $income - $expense,
            'held_by_collectors' => $held,
            'pending_verification' => [
                'count' => (int) (clone $pending)->count(),
                'amount' => (int) (clone $pending)->sum('handed_amount'),
            ],
            'verified_total' => $verified,
            'treasury_cash' => $verified - $expense,
            'month' => [
                'period' => CashPeriod::label($year, $month),
                'billed' => $billed,
                'collected' => $collected,
                'outstanding' => $billed - $collected,
            ],
            'arrears' => [
                'households' => (int) (clone $overdue)->distinct()->count('household_id'),
                'total' => (int) (clone $overdue)->sum('amount'),
            ],
            'trend' => $this->trend(),
        ]);
    }

    /** Pemasukan dan pengeluaran 6 bulan terakhir. */
    private function trend(): array
    {
        $first = now()->startOfMonth()->subMonths(5);

        $in = CashPayment::whereNull('voided_at')->where('paid_at', '>=', $first)
            ->get(['amount', 'paid_at'])
            ->groupBy(fn ($p) => $p->paid_at->format('Y-m'))
            ->map(fn ($g) => (int) $g->sum('amount'));

        $out = CashExpense::whereNull('voided_at')->where('spent_on', '>=', $first->toDateString())
            ->get(['amount', 'spent_on'])
            ->groupBy(fn ($e) => $e->spent_on->format('Y-m'))
            ->map(fn ($g) => (int) $g->sum('amount'));

        $rows = [];
        for ($i = 5; $i >= 0; $i--) {
            $key = now()->startOfMonth()->subMonths($i)->format('Y-m');
            $rows[] = ['period' => $key, 'income' => $in->get($key, 0), 'expense' => $out->get($key, 0)];
        }

        return $rows;
    }
}

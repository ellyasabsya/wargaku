<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Registration;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\Withdrawal;
use Illuminate\Support\Carbon;

class DashboardController extends Controller
{
    private const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    private function payState($registration): string
    {
        if ($registration->payments->contains('status', 'paid')) {
            return 'paid';
        }
        $waiting = $registration->payments->contains(
            fn ($p) => ! empty($p->proof_path) && ! in_array($p->status, ['paid', 'rejected', 'failed', 'expired'], true)
        );

        return $waiting ? 'waiting' : 'unpaid';
    }

    public function index()
    {
        $now = now();
        $today = $now->copy()->startOfDay();

        $rows = Payment::with(['registration.plan', 'subscription.plan'])
            ->where('status', 'paid')
            ->get()
            ->map(fn ($p) => [
                'at' => $p->paid_at ?? $p->created_at,
                'amount' => (int) $p->amount,
                'plan' => $p->subscription?->plan?->name ?? $p->registration?->plan?->name ?? 'Lainnya',
            ]);

        $sumFor = fn (Carbon $m) => (int) $rows
            ->filter(fn ($r) => $r['at']->format('Y-m') === $m->format('Y-m'))
            ->sum('amount');

        $chart = [];
        for ($i = 5; $i >= 0; $i--) {
            $m = $now->copy()->startOfMonth()->subMonths($i);
            $chart[] = ['month' => self::MONTHS[$m->month - 1], 'revenue' => $sumFor($m)];
        }

        $thisMonth = $sumFor($now);
        $prevMonth = $sumFor($now->copy()->startOfMonth()->subMonth());
        $change = $prevMonth > 0 ? round(($thisMonth - $prevMonth) / $prevMonth * 100, 1) : null;

        $byPlan = $rows->groupBy('plan')
            ->map(fn ($g, $name) => ['name' => $name, 'total' => (int) $g->sum('amount'), 'count' => $g->count()])
            ->sortByDesc('total')
            ->values();

        $activeTenants = Subscription::where('status', 'active')
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $today))
            ->pluck('tenant_id')->unique()->count();

        $pending = Registration::with(['plan', 'payments'])->where('status', 'pending')->latest()->get();

        $renewals = Payment::with(['subscription.tenant', 'subscription.plan'])
            ->whereNotNull('subscription_id')
            ->whereNotNull('proof_path')
            ->whereNotIn('status', ['paid', 'rejected', 'failed', 'expired'])
            ->latest()->get();

        $actions = collect();
        foreach ($pending as $r) {
            $actions->push([
                'kind' => 'registration',
                'title' => $r->organization_name,
                'sub' => ($r->contact_name ?? '-') . ' · ' . ($r->plan?->name ?? 'Belum memilih paket'),
                'pay' => $this->payState($r),
                'to' => '/admin/pendaftaran',
                'at' => optional($r->created_at)->toIso8601String(),
            ]);
        }
        foreach ($renewals as $p) {
            $actions->push([
                'kind' => 'renewal',
                'title' => $p->subscription?->tenant?->name ?? 'RT',
                'sub' => 'Perpanjangan · ' . ($p->subscription?->plan?->name ?? '-'),
                'pay' => 'waiting',
                'to' => '/admin/langganan',
                'at' => optional($p->created_at)->toIso8601String(),
            ]);
        }
        $actions = $actions->sortBy(fn ($a) => $a['pay'] === 'waiting' ? 0 : 1)->values()->take(8);

        $awaiting = $pending->filter(fn ($r) => $this->payState($r) === 'waiting')->count() + $renewals->count();

        $expiring = Subscription::with(['tenant', 'plan'])
            ->where('status', 'active')
            ->whereNotNull('ends_at')
            ->whereBetween('ends_at', [$today, $now->copy()->addDays(30)->endOfDay()])
            ->orderBy('ends_at')
            ->limit(6)
            ->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'tenant' => $s->tenant?->name ?? 'RT',
                'plan' => $s->plan?->name ?? '-',
                'ends_at' => $s->ends_at->toDateString(),
                'days_left' => (int) $today->diffInDays($s->ends_at->copy()->startOfDay(), false),
            ]);

        $recent = Registration::with(['plan', 'payments'])->latest()->limit(5)->get()
            ->map(fn ($r) => [
                'id' => $r->id,
                'organization' => $r->organization_name,
                'rt' => 'RT ' . $r->rt_number . ' / RW ' . $r->rw_number,
                'plan' => $r->plan?->name ?? '-',
                'status' => $r->status,
                'pay' => $this->payState($r),
                'at' => optional($r->created_at)->toIso8601String(),
            ]);

        return response()->json([
            'cards' => [
                'revenue_month' => $thisMonth,
                'revenue_change' => $change,
                'revenue_total' => (int) $rows->sum('amount'),
                'withdrawn_total' => (int) Withdrawal::sum('amount'),
                'withdrawn_month' => (int) Withdrawal::where('withdrawn_at', '>=', $now->copy()->startOfMonth()->toDateString())->sum('amount'),
                'balance' => (int) $rows->sum('amount') - (int) Withdrawal::sum('amount'),
                'active_tenants' => $activeTenants,
                'total_tenants' => Tenant::count(),
                'pending_registrations' => $pending->count(),
                'awaiting_confirmation' => $awaiting,
                'expired_subscriptions' => Subscription::whereNotNull('ends_at')->where('ends_at', '<', $today)->count(),
                'rejected_registrations' => Registration::where('status', 'rejected')->count(),
            ],
            'chart' => $chart,
            'by_plan' => $byPlan,
            'actions' => $actions,
            'expiring' => $expiring,
            'recent' => $recent,
        ]);
    }
}

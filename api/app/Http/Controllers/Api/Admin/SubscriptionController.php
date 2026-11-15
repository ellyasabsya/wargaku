<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Registration;
use App\Models\Subscription;
use App\Models\User;
use App\Support\Notify;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SubscriptionController extends Controller
{
    public static function state(Subscription $s): array
    {
        if (! $s->ends_at) {
            return ['days_left' => null, 'state' => 'unlimited'];
        }
        $days = (int) now()->startOfDay()->diffInDays($s->ends_at->copy()->startOfDay(), false);
        $state = $s->isExpired() ? 'expired' : ($days <= 7 ? 'expiring' : 'active');

        return ['days_left' => $days, 'state' => $state];
    }

    private function stateScope($q, string $state)
    {
        $today = now()->startOfDay();
        $limit = $today->copy()->addDays(7)->toDateString();

        return match ($state) {
            'expired' => $q->whereNotNull('ends_at')->whereDate('ends_at', '<', $today->toDateString()),
            'expiring' => $q->whereNotNull('ends_at')->whereDate('ends_at', '>=', $today->toDateString())->whereDate('ends_at', '<=', $limit),
            'active' => $q->whereNotNull('ends_at')->whereDate('ends_at', '>', $limit),
            default => $q,
        };
    }

    public function index(Request $request)
    {
        $state = (string) $request->query('state', 'all');

        $base = fn () => Subscription::where('status', 'active');

        $counts = [
            'all' => $base()->count(),
            'active' => $this->stateScope($base(), 'active')->count(),
            'expiring' => $this->stateScope($base(), 'expiring')->count(),
            'expired' => $this->stateScope($base(), 'expired')->count(),
        ];

        $page = $this->stateScope($base()->with(['tenant', 'plan']), $state)
            ->orderByRaw('ends_at IS NULL, ends_at ASC')
            ->paginate(10);

        $subs = $page->getCollection();

        $regs = Registration::whereIn('tenant_id', $subs->pluck('tenant_id'))->get()->keyBy('tenant_id');
        $users = User::whereIn('tenant_id', $subs->pluck('tenant_id'))->get()->groupBy('tenant_id');
        $waiting = Payment::where('status', 'waiting')->whereIn('subscription_id', $subs->pluck('id'))->get()->keyBy('subscription_id');

        $data = $subs->map(function ($s) use ($regs, $users, $waiting) {
            $reg = $regs->get($s->tenant_id);
            $user = optional($users->get($s->tenant_id))->first();

            return [
                'id' => $s->id,
                'tenant' => $s->tenant?->name,
                'rt_number' => $reg?->rt_number,
                'rw_number' => $reg?->rw_number,
                'contact_name' => $reg?->contact_name ?? $user?->name,
                'email' => $reg?->email ?? $user?->email,
                'phone' => $reg?->phone,
                'plan' => $s->plan?->name,
                'billing_period' => $s->plan?->billing_period,
                'starts_at' => $s->starts_at,
                'ends_at' => $s->ends_at,
                'waiting_payment' => (bool) $waiting->get($s->id),
            ] + self::state($s);
        })->values();

        return response()->json([
            'data' => $data,
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
                'from' => $page->firstItem(),
                'to' => $page->lastItem(),
            ],
            'counts' => $counts,
        ]);
    }

    // Konfirmasi transfer yang menunggu, atau perpanjang langsung (uang masuk lewat jalur lain)
    public function extend(Request $request, Subscription $subscription)
    {
        $subscription->load('plan');
        if (! $subscription->nextEnd()) {
            return response()->json(['message' => 'Paket sekali bayar tidak punya masa aktif untuk diperpanjang.'], 422);
        }

        DB::transaction(function () use ($request, $subscription) {
            $payment = Payment::where('subscription_id', $subscription->id)
                ->where('method', 'manual')->where('status', 'waiting')->latest('id')->first();

            if (! $payment) {
                $payment = new Payment([
                    'subscription_id' => $subscription->id,
                    'order_id' => 'REN-' . $subscription->id . '-' . now()->format('YmdHis') . '-' . Str::upper(Str::random(4)),
                    'amount' => (int) round($subscription->plan?->price ?? 0),
                    'method' => 'manual',
                ]);
            }

            $payment->fill([
                'status' => 'paid',
                'paid_at' => now(),
                'confirmed_by' => $request->user()->id,
                'confirmed_at' => now(),
                'admin_note' => null,
            ])->save();

            $subscription->extendOnePeriod();
        });

        $fresh = $subscription->fresh();

        try {
            Notify::toTenant(
                $subscription->tenant_id,
                'Perpanjangan dikonfirmasi',
                'Langganan paket ' . ($subscription->plan?->name ?? '-') . ' aktif sampai ' . optional($fresh->ends_at)->format('d/m/Y') . '.',
                '/langganan',
                'success'
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['ends_at' => $fresh->ends_at]);
    }

    public function rejectPayment(Request $request, Subscription $subscription)
    {
        $data = $request->validate(['note' => 'required|string|max:500']);

        $payment = Payment::where('subscription_id', $subscription->id)
            ->where('method', 'manual')->where('status', 'waiting')->latest('id')->first();

        if (! $payment) {
            return response()->json(['message' => 'Tidak ada bukti transfer yang menunggu.'], 422);
        }

        $payment->update(['status' => 'rejected', 'admin_note' => $data['note']]);

        try {
            Notify::toTenant(
                $subscription->tenant_id,
                'Bukti transfer ditolak',
                'Alasan: ' . $data['note'],
                '/langganan',
                'warning'
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['message' => 'OK']);
    }

    public function proof(Subscription $subscription)
    {
        $payment = Payment::where('subscription_id', $subscription->id)
            ->where('method', 'manual')->whereNotNull('proof_path')->latest('id')->first();

        abort_unless($payment && Storage::disk('local')->exists($payment->proof_path), 404, 'Bukti tidak ada.');

        return Storage::disk('local')->response($payment->proof_path);
    }

    // Untuk pengurus RT: dipakai banner pengingat dan penguncian di aplikasi
    public function current(Request $request)
    {
        $tenantId = $request->user()->tenant_id;
        if (! $tenantId) {
            return response()->json(null);
        }

        $s = Subscription::with('plan')->where('tenant_id', $tenantId)->where('status', 'active')->latest('id')->first();
        if (! $s) {
            return response()->json(null);
        }

        return response()->json([
            'plan' => $s->plan?->name,
            'starts_at' => $s->starts_at,
            'ends_at' => $s->ends_at,
        ] + self::state($s));
    }
}

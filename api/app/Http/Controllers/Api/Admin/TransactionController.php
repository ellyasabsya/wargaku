<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\User;
use App\Models\Withdrawal;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class TransactionController extends Controller
{
    private function saldo(): array
    {
        $in = (int) Payment::where('status', 'paid')->sum('amount');
        $out = (int) Withdrawal::sum('amount');

        return [$in, $out];
    }

    public function index(Request $r)
    {
        $r->validate(['from' => 'nullable|date', 'to' => 'nullable|date']);

        $names = User::whereIn('id', Withdrawal::pluck('created_by')->filter()->unique())->pluck('name', 'id');

        $masuk = Payment::with(['registration.plan', 'subscription.tenant', 'subscription.plan'])->get()->map(function ($p) {
            $at = $p->paid_at ?? $p->created_at;
            $plan = $p->subscription?->plan?->name ?? $p->registration?->plan?->name;

            return [
                'key' => 'in-' . $p->id,
                'type' => 'in',
                'at' => $at,
                'date' => optional($at)->toIso8601String(),
                'ref' => (string) $p->order_id,
                'name' => $p->registration?->organization_name ?? $p->subscription?->tenant?->name ?? '-',
                'desc' => ($p->subscription_id ? 'Perpanjangan' : 'Pendaftaran') . ($plan ? ' · ' . $plan : ''),
                'method' => (string) $p->method,
                'status' => (string) $p->status,
                'amount' => (int) $p->amount,
                'withdrawal_id' => null,
                'note' => $p->admin_note,
                'by' => null,
            ];
        });

        $keluar = Withdrawal::all()->map(function ($w) use ($names) {
            $at = Carbon::parse($w->withdrawn_at->toDateString() . ' ' . $w->created_at->format('H:i:s'));

            return [
                'key' => 'out-' . $w->id,
                'type' => 'out',
                'at' => $at,
                'date' => $at->toIso8601String(),
                'ref' => 'TARIK-' . str_pad((string) $w->id, 5, '0', STR_PAD_LEFT),
                'name' => $w->bank_name . ' · ' . $w->account_number,
                'desc' => 'Atas nama ' . $w->account_holder,
                'method' => 'withdrawal',
                'status' => 'done',
                'amount' => (int) $w->amount,
                'withdrawal_id' => $w->id,
                'note' => $w->note,
                'by' => $names[$w->created_by] ?? null,
            ];
        });

        $all = $masuk->concat($keluar);
        if ($v = $r->query('type')) {
            $all = $all->where('type', $v);
        }
        if ($v = $r->query('method')) {
            $all = $all->where('method', $v);
        }
        if ($v = $r->query('status')) {
            $all = $all->where('status', $v);
        }
        if ($v = $r->query('from')) {
            $d = Carbon::parse($v)->startOfDay();
            $all = $all->filter(fn ($x) => $x['at'] && $x['at']->gte($d));
        }
        if ($v = $r->query('to')) {
            $d = Carbon::parse($v)->endOfDay();
            $all = $all->filter(fn ($x) => $x['at'] && $x['at']->lte($d));
        }
        if ($q = mb_strtolower(trim((string) $r->query('q')))) {
            $all = $all->filter(fn ($x) => str_contains(mb_strtolower($x['ref'] . ' ' . $x['name'] . ' ' . $x['desc']), $q));
        }
        $all = $all->sortByDesc(fn ($x) => optional($x['at'])->timestamp ?? 0)->values();

        $total = $all->count();
        if ($r->query('per_page') === 'all') {
            $page = 1;
            $last = 1;
            $data = $all;
        } else {
            $per = 20;
            $page = max(1, (int) $r->query('page', 1));
            $last = max(1, (int) ceil($total / $per));
            $data = $all->slice(($page - 1) * $per, $per)->values();
        }

        [$in, $out] = $this->saldo();
        $ms = now()->startOfMonth();
        $monthIn = (int) Payment::where('status', 'paid')->where(function ($q) use ($ms) {
            $q->where('paid_at', '>=', $ms)->orWhere(fn ($q2) => $q2->whereNull('paid_at')->where('created_at', '>=', $ms));
        })->sum('amount');

        return response()->json([
            'data' => $data->map(fn ($x) => collect($x)->except('at')->all())->values(),
            'total' => $total,
            'page' => $page,
            'last_page' => $last,
            'methods' => Payment::query()->distinct()->pluck('method')->filter()->values(),
            'summary' => [
                'total_in' => $in,
                'total_out' => $out,
                'balance' => $in - $out,
                'pending' => Payment::whereNotIn('status', ['paid', 'rejected', 'failed', 'expired'])->count(),
                'month_in' => $monthIn,
                'month_out' => (int) Withdrawal::where('withdrawn_at', '>=', $ms->toDateString())->sum('amount'),
            ],
        ]);
    }

    public function store(Request $r)
    {
        $d = $r->validate([
            'amount' => 'required|integer|min:1',
            'bank_name' => 'required|string|max:100',
            'account_number' => 'required|string|max:50',
            'account_holder' => 'required|string|max:100',
            'note' => 'nullable|string|max:500',
            'withdrawn_at' => 'required|date',
        ]);

        $w = DB::transaction(function () use ($d, $r) {
            [$in, $out] = $this->saldo();
            $saldo = $in - $out;
            if ($d['amount'] > $saldo) {
                throw ValidationException::withMessages([
                    'amount' => 'Jumlah melebihi saldo tersedia (Rp ' . number_format($saldo, 0, ',', '.') . ').',
                ]);
            }

            return Withdrawal::create($d + ['created_by' => $r->user()->id]);
        });

        Log::info('Penarikan dana dicatat', ['id' => $w->id, 'amount' => $w->amount, 'by' => $r->user()->id]);

        return response()->json(['id' => $w->id], 201);
    }

    public function destroy(Request $r, Withdrawal $withdrawal)
    {
        Log::info('Catatan penarikan dihapus', ['id' => $withdrawal->id, 'amount' => $withdrawal->amount, 'by' => $r->user()->id]);
        $withdrawal->delete();

        return response()->json(['ok' => true]);
    }
}

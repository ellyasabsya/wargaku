<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashPayment;
use App\Services\Kas\CashPaymentService;
use App\Support\CashPeriod;
use App\Support\CashPresenter;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    // Pengurus melihat semua pembayaran, petugas hanya yang ia terima sendiri.
    public function index(Request $request)
    {
        $v = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'status' => ['nullable', 'in:valid,void'],
            'collector_id' => ['nullable', 'integer'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);

        $user = $request->user();
        $isPengurus = $user->hasRole('pengurus');

        $base = CashPayment::query();

        if (! $isPengurus) {
            $base->where('received_by', $user->id);
        } elseif (! empty($v['collector_id'])) {
            $base->where('received_by', (int) $v['collector_id']);
        }

        if (! empty($v['period'])) {
            [$year, $month] = CashPeriod::parse($v['period']);
            $base->whereHas('bill', fn ($b) => $b->where('period_year', $year)->where('period_month', $month));
        }

        if (($v['status'] ?? null) === 'valid') {
            $base->whereNull('voided_at');
        } elseif (($v['status'] ?? null) === 'void') {
            $base->whereNotNull('voided_at');
        }

        if (! empty($v['from'])) {
            $base->whereDate('paid_at', '>=', $v['from']);
        }
        if (! empty($v['to'])) {
            $base->whereDate('paid_at', '<=', $v['to']);
        }

        if (! empty($v['q'])) {
            $q = $v['q'];
            $base->whereHas('bill.household', fn ($h) => $h->where('head_name', 'like', "%{$q}%"));
        }

        $validTotal = (int) (clone $base)->whereNull('voided_at')->sum('amount');

        $page = (clone $base)->with([
            'bill.household:id,head_name,address',
            'bill.fund:id,name',
            'receiver:id,name',
        ])->orderByDesc('paid_at')->orderByDesc('id')->paginate((int) ($v['per_page'] ?? 20));

        $rows = $page->getCollection()->map(fn (CashPayment $p) => [
            'id' => $p->id,
            'amount' => $p->amount,
            'paid_at' => $p->paid_at?->toIso8601String(),
            'status' => $p->voided_at ? 'void' : 'valid',
            'void_reason' => $p->void_reason,
            'household' => $p->bill?->household?->head_name,
            'address' => $p->bill?->household?->address,
            'fund' => $p->bill?->fund?->name,
            'period' => $p->bill?->periodKey(),
            'collector' => $p->receiver?->name,
            'can_void' => $isPengurus && ! $p->voided_at && ! $p->cash_handover_id,
        ])->values();

        return response()->json([
            'data' => $rows,
            'meta' => CashPresenter::meta($page),
            'summary' => ['valid_total' => $validTotal],
        ]);
    }

    public function void(Request $request, int $payment, CashPaymentService $service)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:255']]);

        $model = CashPayment::findOrFail($payment);
        $voided = $service->void($request->user(), $model, $data['reason']);

        return response()->json([
            'message' => 'Pembayaran dibatalkan. Tagihan kembali berstatus belum bayar.',
            'payment' => CashPresenter::payment($voided),
        ]);
    }
}

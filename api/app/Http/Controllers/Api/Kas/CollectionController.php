<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashBill;
use App\Models\CashVisit;
use App\Services\Kas\CashPaymentService;
use App\Services\Kas\CashVisitService;
use App\Support\CashPeriod;
use App\Support\CashPresenter;
use Illuminate\Http\Request;

class CollectionController extends Controller
{
    // Daftar penagihan satu periode: satu baris per tagihan (KK x jenis iuran).
    public function index(Request $request)
    {
        $v = $request->validate([
            'period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'status' => ['nullable', 'in:paid,unpaid,not_met'],
            'q' => ['nullable', 'string', 'max:100'],
            'fund_id' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);

        [$year, $month] = isset($v['period']) ? CashPeriod::parse($v['period']) : CashPeriod::current();

        $base = CashBill::where('period_year', $year)->where('period_month', $month);
        if (! empty($v['fund_id'])) {
            $base->where('cash_fund_id', (int) $v['fund_id']);
        }

        $s = (clone $base)->selectRaw(
            "COUNT(*) as total, "
            . "SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as paid, "
            . "SUM(amount) as total_amount, "
            . "SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END) as paid_amount"
        )->first();

        $visits = CashVisit::where('period_year', $year)
            ->where('period_month', $month)
            ->orderBy('visited_at')
            ->get()
            ->keyBy('household_id');

        $list = (clone $base)->with([
            'household:id,head_name,address,kk_number',
            'fund:id,name',
            'activePayment.receiver:id,name',
        ]);

        $status = $v['status'] ?? null;
        if ($status === 'paid') {
            $list->where('status', CashBill::PAID);
        } elseif ($status === 'unpaid') {
            $list->where('status', CashBill::UNPAID);
        } elseif ($status === 'not_met') {
            $list->where('status', CashBill::UNPAID)->whereIn('household_id', $visits->keys()->all());
        }

        if (! empty($v['q'])) {
            $q = $v['q'];
            $list->whereHas('household', fn ($h) => $h
                ->where('head_name', 'like', "%{$q}%")
                ->orWhere('address', 'like', "%{$q}%"));
        }

        // Yang belum bayar tampil lebih dulu
        $page = $list->orderByDesc('status')->orderBy('household_id')
            ->paginate((int) ($v['per_page'] ?? 20));

        $rows = $page->getCollection()->map(fn (CashBill $b) => CashPresenter::bill(
            $b,
            $b->status === CashBill::UNPAID ? $visits->get($b->household_id) : null
        ))->values();

        $total = (int) $s->total;
        $paid = (int) $s->paid;

        return response()->json([
            'period' => CashPeriod::label($year, $month),
            'data' => $rows,
            'meta' => CashPresenter::meta($page),
            'summary' => [
                'total' => $total,
                'paid' => $paid,
                'unpaid' => $total - $paid,
                'total_amount' => (int) $s->total_amount,
                'paid_amount' => (int) $s->paid_amount,
                'unpaid_amount' => (int) $s->total_amount - (int) $s->paid_amount,
            ],
        ]);
    }

    public function pay(Request $request, int $bill, CashPaymentService $service)
    {
        $data = $request->validate(['client_uuid' => ['required', 'uuid']]);

        $model = CashBill::findOrFail($bill);
        [$payment, $replayed] = $service->pay($request->user(), $model, $data['client_uuid']);

        return response()->json([
            'message' => $replayed ? 'Pembayaran ini sudah tercatat.' : 'Pembayaran dicatat.',
            'payment' => CashPresenter::payment($payment),
            'bill' => ['id' => $model->id, 'status' => CashBill::PAID],
        ], $replayed ? 200 : 201);
    }

    public function visit(Request $request, CashVisitService $service)
    {
        $data = $request->validate([
            'household_id' => ['required', 'integer'],
            'period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'client_uuid' => ['required', 'uuid'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        [$year, $month] = isset($data['period']) ? CashPeriod::parse($data['period']) : CashPeriod::current();

        [$visit, $replayed] = $service->record(
            $request->user(),
            (int) $data['household_id'],
            $year,
            $month,
            $data['client_uuid'],
            $data['note'] ?? null
        );

        return response()->json([
            'message' => 'Kunjungan dicatat.',
            'visit' => [
                'id' => $visit->id,
                'household_id' => $visit->household_id,
                'visited_at' => $visit->visited_at?->toIso8601String(),
                'note' => $visit->note,
            ],
        ], $replayed ? 200 : 201);
    }
}

<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashHandover;
use App\Models\CashPayment;
use App\Services\Kas\CashHandoverService;
use App\Support\CashPresenter;
use Illuminate\Http\Request;

class HandoverController extends Controller
{
    // Uang tunai yang masih dipegang pengguna dan belum diserahkan.
    public function summary(Request $request)
    {
        $q = CashPayment::where('received_by', $request->user()->id)
            ->whereNull('voided_at')
            ->whereNull('cash_handover_id');

        return response()->json([
            'count' => (int) (clone $q)->count(),
            'amount' => (int) (clone $q)->sum('amount'),
        ]);
    }

    public function index(Request $request)
    {
        $v = $request->validate([
            'status' => ['nullable', 'in:submitted,verified,rejected'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);

        $user = $request->user();
        $q = CashHandover::query();

        if (! $user->hasRole('pengurus')) {
            $q->where('collector_id', $user->id);
        }
        if (! empty($v['status'])) {
            $q->where('status', $v['status']);
        }

        $page = $q->with(['collector:id,name', 'verifier:id,name'])
            ->withCount('payments')
            ->orderByDesc('handed_at')->orderByDesc('id')
            ->paginate((int) ($v['per_page'] ?? 20));

        return response()->json([
            'data' => $page->getCollection()->map(fn (CashHandover $h) => $this->row($h))->values(),
            'meta' => CashPresenter::meta($page),
        ]);
    }

    public function store(Request $request, CashHandoverService $service)
    {
        $data = $request->validate([
            'handed_amount' => ['required', 'integer', 'min:0', 'max:1000000000'],
            'note' => ['nullable', 'string', 'max:255'],
            'client_uuid' => ['required', 'uuid'],
        ]);

        [$h, $replayed] = $service->submit(
            $request->user(),
            (int) $data['handed_amount'],
            $data['note'] ?? null,
            $data['client_uuid']
        );

        return response()->json([
            'message' => $replayed ? 'Serah terima ini sudah tercatat.' : 'Serah terima dicatat, menunggu verifikasi.',
            'handover' => $this->row($h),
        ], $replayed ? 200 : 201);
    }

    public function verify(Request $request, int $handover, CashHandoverService $service)
    {
        $data = $request->validate(['review_note' => ['nullable', 'string', 'max:255']]);

        $h = $service->verify($request->user(), $handover, $data['review_note'] ?? null);

        return response()->json(['message' => 'Serah terima diverifikasi.', 'handover' => $this->row($h)]);
    }

    public function reject(Request $request, int $handover, CashHandoverService $service)
    {
        $data = $request->validate(['review_note' => ['required', 'string', 'min:3', 'max:255']]);

        $h = $service->reject($request->user(), $handover, $data['review_note']);

        return response()->json([
            'message' => 'Serah terima ditolak. Pembayaran dilepas dan bisa diserahkan ulang.',
            'handover' => $this->row($h),
        ]);
    }

    private function row(CashHandover $h): array
    {
        return [
            'id' => $h->id,
            'status' => $h->status,
            'collector' => $h->relationLoaded('collector') ? $h->collector?->name : null,
            'expected_amount' => $h->expected_amount,
            'handed_amount' => $h->handed_amount,
            'difference' => $h->difference,
            'note' => $h->note,
            'review_note' => $h->review_note,
            'handed_at' => $h->handed_at?->toIso8601String(),
            'reviewed_at' => $h->reviewed_at?->toIso8601String(),
            'verified_by' => $h->relationLoaded('verifier') ? $h->verifier?->name : null,
            'payments_count' => $h->payments_count ?? null,
        ];
    }
}

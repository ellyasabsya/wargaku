<?php

namespace App\Support;

use App\Models\CashBill;
use App\Models\CashPayment;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

final class CashPresenter
{
    public static function meta(LengthAwarePaginator $p): array
    {
        return [
            'current_page' => $p->currentPage(),
            'last_page' => $p->lastPage(),
            'total' => $p->total(),
            'from' => $p->firstItem(),
            'to' => $p->lastItem(),
            'per_page' => $p->perPage(),
        ];
    }

    public static function payment(CashPayment $p): array
    {
        return [
            'id' => $p->id,
            'amount' => $p->amount,
            'paid_at' => $p->paid_at?->toIso8601String(),
            'received_by' => $p->relationLoaded('receiver') ? $p->receiver?->name : null,
            'status' => $p->voided_at ? 'void' : 'valid',
        ];
    }

    public static function bill(CashBill $b, $visit = null): array
    {
        return [
            'id' => $b->id,
            'period' => $b->periodKey(),
            'amount' => $b->amount,
            'status' => $b->status,
            'household' => $b->relationLoaded('household') && $b->household ? [
                'id' => $b->household->id,
                'head_name' => $b->household->head_name,
                'address' => $b->household->address,
                'kk_number' => $b->household->kk_number,
            ] : null,
            'fund' => $b->relationLoaded('fund') && $b->fund
                ? ['id' => $b->fund->id, 'name' => $b->fund->name]
                : null,
            'payment' => $b->relationLoaded('activePayment') && $b->activePayment
                ? self::payment($b->activePayment)
                : null,
            'visit' => $visit ? [
                'visited_at' => $visit->visited_at?->toIso8601String(),
                'note' => $visit->note,
            ] : null,
        ];
    }
}

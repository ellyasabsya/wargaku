<?php

namespace App\Services\Kas;

use App\Models\CashBill;
use App\Models\CashPayment;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class CashPaymentService
{
    /**
     * Catat pembayaran lunas. Nominal selalu diambil dari tagihan, bukan dari request.
     *
     * @return array{0:CashPayment, 1:bool} [pembayaran, true bila ini ulangan dari client_uuid yang sama]
     */
    public function pay(User $actor, CashBill $bill, string $clientUuid): array
    {
        $existing = CashPayment::where('client_uuid', $clientUuid)->first();
        if ($existing) {
            return $this->replay($existing, $bill);
        }

        try {
            return DB::transaction(function () use ($actor, $bill, $clientUuid) {
                $locked = CashBill::whereKey($bill->id)->lockForUpdate()->firstOrFail();

                if ($locked->status !== CashBill::UNPAID) {
                    $this->settled($locked);
                }

                $payment = CashPayment::create([
                    'cash_bill_id' => $locked->id,
                    'amount' => $locked->amount,
                    'paid_at' => now(),
                    'received_by' => $actor->id,
                    'client_uuid' => $clientUuid,
                    'active' => 1,
                ]);

                $locked->update(['status' => CashBill::PAID]);

                CashAudit::log($actor, 'payment.created', $payment, [
                    'bill_id' => $locked->id,
                    'amount' => $payment->amount,
                    'period' => $locked->periodKey(),
                ]);

                return [$payment->load('receiver:id,name'), false];
            });
        } catch (UniqueConstraintViolationException $e) {
            // Dua permintaan bersamaan: yang kalah ditolak atau dianggap ulangan.
            $existing = CashPayment::where('client_uuid', $clientUuid)->first();
            if ($existing) {
                return $this->replay($existing, $bill);
            }
            $this->settled($bill);
        }
    }

    public function void(User $actor, CashPayment $payment, string $reason): CashPayment
    {
        return DB::transaction(function () use ($actor, $payment, $reason) {
            $p = CashPayment::whereKey($payment->id)->lockForUpdate()->firstOrFail();

            if ($p->voided_at) {
                Conflict::raise('Pembayaran ini sudah dibatalkan.');
            }
            if ($p->cash_handover_id) {
                Conflict::raise('Pembayaran sudah masuk serah terima. Tolak serah terima itu dulu sebelum membatalkan.');
            }

            $p->update([
                'voided_at' => now(),
                'voided_by' => $actor->id,
                'void_reason' => $reason,
                'active' => null,
            ]);

            CashBill::whereKey($p->cash_bill_id)->firstOrFail()->update(['status' => CashBill::UNPAID]);

            CashAudit::log($actor, 'payment.voided', $p, [
                'bill_id' => $p->cash_bill_id,
                'amount' => $p->amount,
                'reason' => $reason,
            ]);

            return $p->load('receiver:id,name');
        });
    }

    private function replay(CashPayment $existing, CashBill $bill): array
    {
        if ($existing->cash_bill_id !== $bill->id) {
            Conflict::raise('ID transaksi ini sudah dipakai untuk tagihan lain.');
        }

        return [$existing->load('receiver:id,name'), true];
    }

    private function settled(CashBill $bill): never
    {
        $paid = CashPayment::with('receiver:id,name')
            ->where('cash_bill_id', $bill->id)
            ->where('active', 1)
            ->first();

        Conflict::raise(
            $bill->status === CashBill::VOID ? 'Tagihan ini sudah dibatalkan.' : 'Tagihan ini sudah lunas.',
            [
                'paid_by' => $paid?->receiver?->name,
                'paid_at' => $paid?->paid_at?->toIso8601String(),
            ]
        );
    }
}

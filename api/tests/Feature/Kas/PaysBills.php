<?php

namespace Tests\Feature\Kas;

use App\Models\CashBill;
use App\Models\User;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

trait PaysBills
{
    /** Membayar tagihan lewat API sebagai $user; mengembalikan id pembayaran. */
    protected function payAs(User $user, CashBill $bill): int
    {
        Sanctum::actingAs($user);

        return (int) $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => (string) Str::uuid()])
            ->assertCreated()
            ->json('payment.id');
    }
}

<?php

namespace Tests\Feature\Kas;

use App\Models\CashBill;
use App\Models\CashPayment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CashPaymentTest extends TestCase
{
    use RefreshDatabase, KasHelpers;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-15 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function scenario(): array
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $petugas = $this->makeUser($t, 'petugas_kas');
        $household = $this->makeHousehold($t);
        $fund = $this->makeFund($t);
        $bill = $this->makeBill($t, $household, $fund, '2026-11');

        return [$t, $pengurus, $petugas, $bill, $household];
    }

    private function uuid(): string
    {
        return (string) Str::uuid();
    }

    public function test_payment_uses_amount_from_bill_and_records_collector(): void
    {
        [$t, , $petugas, $bill] = $this->scenario();
        Sanctum::actingAs($petugas);

        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $this->uuid(), 'amount' => 1])
            ->assertCreated();

        $this->inTenant($t, function () use ($bill, $petugas) {
            $p = CashPayment::first();
            $this->assertSame(50000, $p->amount);
            $this->assertSame($petugas->id, $p->received_by);
            $this->assertSame(1, $p->active);
            $this->assertSame('paid', CashBill::find($bill->id)->status);
        });
    }

    public function test_second_payment_for_same_bill_is_rejected(): void
    {
        [$t, , $petugas, $bill] = $this->scenario();
        Sanctum::actingAs($petugas);

        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $this->uuid()])->assertCreated();
        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $this->uuid()])->assertStatus(409);

        $this->assertSame(1, $this->inTenant($t, fn () => CashPayment::count()));
    }

    public function test_same_client_uuid_is_idempotent(): void
    {
        [$t, , $petugas, $bill] = $this->scenario();
        Sanctum::actingAs($petugas);
        $uuid = $this->uuid();

        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $uuid])->assertCreated();
        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $uuid])->assertOk();

        $this->assertSame(1, $this->inTenant($t, fn () => CashPayment::count()));
    }

    public function test_void_returns_bill_to_unpaid_and_allows_repayment(): void
    {
        [$t, $pengurus, $petugas, $bill] = $this->scenario();

        Sanctum::actingAs($petugas);
        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $this->uuid()])->assertCreated();
        $paymentId = $this->inTenant($t, fn () => CashPayment::first()->id);

        Sanctum::actingAs($pengurus);
        $this->postJson("/api/kas/payments/{$paymentId}/void", ['reason' => 'Salah catat'])->assertOk();
        $this->assertSame('unpaid', $this->inTenant($t, fn () => CashBill::find($bill->id)->status));

        Sanctum::actingAs($petugas);
        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $this->uuid()])->assertCreated();

        $this->inTenant($t, function () {
            $this->assertSame(2, CashPayment::count());
            $this->assertSame(1, CashPayment::where('active', 1)->count());
        });
    }

    public function test_petugas_cannot_void_a_payment(): void
    {
        [$t, , $petugas, $bill] = $this->scenario();
        Sanctum::actingAs($petugas);

        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $this->uuid()])->assertCreated();
        $paymentId = $this->inTenant($t, fn () => CashPayment::first()->id);

        $this->postJson("/api/kas/payments/{$paymentId}/void", ['reason' => 'Coba batalkan'])->assertForbidden();
    }

    public function test_warga_and_super_admin_cannot_use_collection(): void
    {
        [$t, , , $bill] = $this->scenario();

        foreach ([$this->makeUser($t, 'warga'), $this->makeUser(null, 'super_admin')] as $user) {
            Sanctum::actingAs($user);
            $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $this->uuid()])->assertForbidden();
            $this->getJson('/api/kas/collection')->assertForbidden();
        }
    }

    public function test_bill_of_another_tenant_is_not_found(): void
    {
        [, , , $bill] = $this->scenario();

        $other = $this->makeTenant('Organisasi B');
        Sanctum::actingAs($this->makeUser($other, 'pengurus'));

        $this->postJson("/api/kas/bills/{$bill->id}/pay", ['client_uuid' => $this->uuid()])->assertNotFound();
    }

    public function test_tenant_without_the_feature_is_blocked(): void
    {
        $t = $this->makeTenant('Tanpa Fitur', false);
        Sanctum::actingAs($this->makeUser($t, 'pengurus'));

        $this->assertContains($this->getJson('/api/kas/funds')->status(), [402, 403]);
    }

    public function test_not_met_visit_does_not_settle_the_bill(): void
    {
        [$t, , $petugas, $bill, $household] = $this->scenario();
        Sanctum::actingAs($petugas);

        $this->postJson('/api/kas/visits', [
            'household_id' => $household->id,
            'client_uuid' => $this->uuid(),
            'note' => 'Rumah kosong',
        ])->assertCreated();

        $this->assertSame('unpaid', $this->inTenant($t, fn () => CashBill::find($bill->id)->status));

        $this->getJson('/api/kas/collection')
            ->assertOk()
            ->assertJsonPath('summary.unpaid', 1)
            ->assertJsonPath('data.0.status', 'unpaid')
            ->assertJsonPath('data.0.visit.note', 'Rumah kosong');
    }
}

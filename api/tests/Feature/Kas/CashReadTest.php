<?php

namespace Tests\Feature\Kas;

use App\Models\CashBill;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CashReadTest extends TestCase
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

    public function test_arrears_only_count_unpaid_bills_before_the_current_month(): void
    {
        $t = $this->makeTenant();
        $household = $this->makeHousehold($t);
        $fund = $this->makeFund($t);

        $this->makeBill($t, $household, $fund, '2026-08', 'paid');
        $this->makeBill($t, $household, $fund, '2026-09');
        $this->makeBill($t, $household, $fund, '2026-10');
        $this->makeBill($t, $household, $fund, '2026-11'); // bulan berjalan, bukan tunggakan

        Sanctum::actingAs($this->makeUser($t, 'petugas_kas'));

        $this->getJson('/api/kas/arrears')
            ->assertOk()
            ->assertJsonPath('summary.households', 1)
            ->assertJsonPath('data.0.months', 2)
            ->assertJsonPath('data.0.total', 100000)
            ->assertJsonPath('data.0.oldest_period', '2026-09');

        $this->getJson("/api/kas/arrears/{$household->id}")
            ->assertOk()
            ->assertJsonPath('months', 2)
            ->assertJsonPath('total', 100000);
    }

    public function test_petugas_history_only_shows_own_payments(): void
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $a = $this->makeUser($t, 'petugas_kas');
        $b = $this->makeUser($t, 'petugas_kas');
        $fund = $this->makeFund($t);
        $billA = $this->makeBill($t, $this->makeHousehold($t, 'Budi'), $fund, '2026-11');
        $billB = $this->makeBill($t, $this->makeHousehold($t, 'Siti'), $fund, '2026-11');

        Sanctum::actingAs($a);
        $this->postJson("/api/kas/bills/{$billA->id}/pay", ['client_uuid' => (string) Str::uuid()])->assertCreated();
        Sanctum::actingAs($b);
        $this->postJson("/api/kas/bills/{$billB->id}/pay", ['client_uuid' => (string) Str::uuid()])->assertCreated();

        Sanctum::actingAs($a);
        $this->getJson('/api/kas/payments')->assertOk()->assertJsonPath('meta.total', 1);

        Sanctum::actingAs($pengurus);
        $this->getJson('/api/kas/payments')->assertOk()->assertJsonPath('meta.total', 2)->assertJsonPath('summary.valid_total', 100000);
    }

    public function test_collection_summary_counts_paid_and_unpaid(): void
    {
        $t = $this->makeTenant();
        $fund = $this->makeFund($t);
        $this->makeBill($t, $this->makeHousehold($t, 'Budi'), $fund, '2026-11', 'paid');
        $this->makeBill($t, $this->makeHousehold($t, 'Siti'), $fund, '2026-11');

        Sanctum::actingAs($this->makeUser($t, 'petugas_kas'));

        $this->getJson('/api/kas/collection?period=2026-11')
            ->assertOk()
            ->assertJsonPath('summary.total', 2)
            ->assertJsonPath('summary.paid', 1)
            ->assertJsonPath('summary.unpaid', 1)
            ->assertJsonPath('summary.paid_amount', 50000)
            ->assertJsonPath('data.0.status', 'unpaid');
    }

    public function test_bills_are_isolated_between_tenants(): void
    {
        $a = $this->makeTenant('Organisasi A');
        $b = $this->makeTenant('Organisasi B');
        $this->makeBill($a, $this->makeHousehold($a), $this->makeFund($a), '2026-11');

        $this->assertSame(0, $this->inTenant($b, fn () => CashBill::count()));
    }

    public function test_bill_cannot_use_a_household_from_another_tenant(): void
    {
        $a = $this->makeTenant('Organisasi A');
        $b = $this->makeTenant('Organisasi B');
        $householdA = $this->makeHousehold($a);
        $fundB = $this->makeFund($b);

        $this->expectException(AuthorizationException::class);
        $this->makeBill($b, $householdA, $fundB, '2026-11');
    }
}

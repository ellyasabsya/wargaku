<?php

namespace Tests\Feature\Kas;

use App\Models\CashBill;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CashBillGenerationTest extends TestCase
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

    public function test_generate_creates_one_bill_per_household_and_is_idempotent(): void
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $this->makeHousehold($t, 'Budi');
        $this->makeHousehold($t, 'Siti');
        $this->makeFund($t);

        Sanctum::actingAs($pengurus);

        $this->postJson('/api/kas/periods/2026-11/generate')->assertOk()->assertJsonPath('created', 2);
        $this->postJson('/api/kas/periods/2026-11/generate')->assertOk()->assertJsonPath('created', 0);

        $this->assertSame(2, $this->inTenant($t, fn () => CashBill::count()));
    }

    public function test_old_bills_keep_their_amount_when_the_fund_changes(): void
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $this->makeHousehold($t);
        $fund = $this->makeFund($t, 50000);

        Sanctum::actingAs($pengurus);
        $this->postJson('/api/kas/periods/2026-10/generate')->assertOk();

        $this->putJson("/api/kas/funds/{$fund->id}", ['amount' => 75000])->assertOk();
        $this->postJson('/api/kas/periods/2026-11/generate')->assertOk();

        $amounts = $this->inTenant($t, fn () => CashBill::orderBy('period_month')->pluck('amount')->all());
        $this->assertSame([50000, 75000], $amounts);
    }

    public function test_inactive_and_future_funds_are_skipped(): void
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $this->makeHousehold($t);
        $this->makeFund($t, 50000, ['name' => 'Aktif']);
        $this->makeFund($t, 20000, ['name' => 'Nonaktif', 'is_active' => false]);
        $this->makeFund($t, 30000, ['name' => 'Mulai Desember', 'starts_on' => '2026-12-01']);

        Sanctum::actingAs($pengurus);

        $this->postJson('/api/kas/periods/2026-11/generate')->assertOk()->assertJsonPath('created', 1);
    }

    public function test_new_household_gets_a_bill_when_regenerated(): void
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $this->makeHousehold($t, 'Budi');
        $this->makeFund($t);

        Sanctum::actingAs($pengurus);
        $this->postJson('/api/kas/periods/2026-11/generate')->assertJsonPath('created', 1);

        $this->makeHousehold($t, 'Warga Baru');
        $this->postJson('/api/kas/periods/2026-11/generate')->assertJsonPath('created', 1);

        $this->assertSame(2, $this->inTenant($t, fn () => CashBill::count()));
    }

    public function test_generate_without_active_fund_is_rejected(): void
    {
        $t = $this->makeTenant();
        Sanctum::actingAs($this->makeUser($t, 'pengurus'));

        $this->postJson('/api/kas/periods/2026-11/generate')->assertStatus(422);
    }

    public function test_petugas_cannot_generate_or_manage_funds(): void
    {
        $t = $this->makeTenant();
        Sanctum::actingAs($this->makeUser($t, 'petugas_kas'));

        $this->postJson('/api/kas/periods/2026-11/generate')->assertForbidden();
        $this->postJson('/api/kas/funds', ['name' => 'X', 'amount' => 1000, 'starts_on' => '2026-11-01'])->assertForbidden();
    }
}

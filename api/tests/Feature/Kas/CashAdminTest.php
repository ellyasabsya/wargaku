<?php

namespace Tests\Feature\Kas;

use App\Models\CashExpense;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CashAdminTest extends TestCase
{
    use RefreshDatabase, KasHelpers, PaysBills;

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

    public function test_dashboard_follows_money_from_collector_to_treasury(): void
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $petugas = $this->makeUser($t, 'petugas_kas');
        $fund = $this->makeFund($t);
        $b1 = $this->makeBill($t, $this->makeHousehold($t, 'Budi'), $fund, '2026-11');
        $b2 = $this->makeBill($t, $this->makeHousehold($t, 'Siti'), $fund, '2026-11');
        $this->makeBill($t, $this->makeHousehold($t, 'Joko'), $fund, '2026-09');

        $this->payAs($petugas, $b1);
        $this->payAs($petugas, $b2);
        $this->inTenant($t, fn () => CashExpense::create([
            'amount' => 30000, 'category' => 'Kebersihan', 'spent_on' => '2026-11-10', 'recorded_by' => $pengurus->id,
        ]));

        Sanctum::actingAs($pengurus);
        $this->getJson('/api/kas/dashboard')->assertOk()
            ->assertJsonPath('income_total', 100000)
            ->assertJsonPath('expense_total', 30000)
            ->assertJsonPath('balance', 70000)
            ->assertJsonPath('held_by_collectors', 100000)
            ->assertJsonPath('month.billed', 100000)
            ->assertJsonPath('month.outstanding', 0)
            ->assertJsonPath('arrears.households', 1)
            ->assertJsonPath('arrears.total', 50000);

        Sanctum::actingAs($petugas);
        $this->postJson('/api/kas/handovers', ['handed_amount' => 100000, 'client_uuid' => (string) Str::uuid()])->assertCreated();

        Sanctum::actingAs($pengurus);
        $res = $this->getJson('/api/kas/dashboard')
            ->assertJsonPath('held_by_collectors', 0)
            ->assertJsonPath('pending_verification.amount', 100000)
            ->assertJsonPath('verified_total', 0);

        $id = $this->getJson('/api/kas/handovers?status=submitted')->json('data.0.id');
        Sanctum::actingAs($this->makeUser($t, 'pengurus'));
        $this->postJson("/api/kas/handovers/{$id}/verify")->assertOk();

        $this->getJson('/api/kas/dashboard')
            ->assertJsonPath('verified_total', 100000)
            ->assertJsonPath('treasury_cash', 70000)
            ->assertJsonPath('pending_verification.count', 0);
    }

    public function test_pengurus_creates_and_revokes_a_collector(): void
    {
        $t = $this->makeTenant();
        Sanctum::actingAs($this->makeUser($t, 'pengurus'));

        $id = $this->postJson('/api/kas/collectors', [
            'name' => 'Pak Rudi', 'email' => 'rudi@uji.test', 'password' => 'rahasia123',
        ])->assertCreated()->json('id');

        $user = User::findOrFail($id);
        $this->assertSame($t->id, $user->tenant_id);
        $this->assertTrue($user->hasRole('petugas_kas'));

        $this->getJson('/api/kas/collectors')->assertOk()->assertJsonCount(1)->assertJsonPath('0.email', 'rudi@uji.test');

        $this->deleteJson("/api/kas/collectors/{$id}")->assertOk();
        $this->assertFalse(User::findOrFail($id)->hasRole('petugas_kas'));
        $this->getJson('/api/kas/collectors')->assertJsonCount(0);
    }

    public function test_collector_email_must_be_unique_and_password_long_enough(): void
    {
        $t = $this->makeTenant();
        $existing = $this->makeUser($t, 'petugas_kas');
        Sanctum::actingAs($this->makeUser($t, 'pengurus'));

        $this->postJson('/api/kas/collectors', ['name' => 'X', 'email' => $existing->email, 'password' => 'rahasia123'])
            ->assertStatus(422)->assertJsonValidationErrors('email');
        $this->postJson('/api/kas/collectors', ['name' => 'X', 'email' => 'baru@uji.test', 'password' => 'pendek'])
            ->assertStatus(422)->assertJsonValidationErrors('password');
    }

    public function test_collectors_of_another_tenant_are_untouchable(): void
    {
        $a = $this->makeTenant('Organisasi A');
        $b = $this->makeTenant('Organisasi B');
        $foreign = $this->makeUser($b, 'petugas_kas');

        Sanctum::actingAs($this->makeUser($a, 'pengurus'));

        $this->getJson('/api/kas/collectors')->assertJsonCount(0);
        $this->deleteJson("/api/kas/collectors/{$foreign->id}")->assertNotFound();
        $this->assertTrue(User::findOrFail($foreign->id)->hasRole('petugas_kas'));
    }
}

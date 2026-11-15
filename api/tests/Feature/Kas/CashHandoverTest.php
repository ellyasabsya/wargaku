<?php

namespace Tests\Feature\Kas;

use App\Models\CashPayment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CashHandoverTest extends TestCase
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

    private function world(): array
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $petugas = $this->makeUser($t, 'petugas_kas');
        $fund = $this->makeFund($t);
        $bills = [];
        foreach (['Budi', 'Siti', 'Joko', 'Tono'] as $name) {
            $bills[] = $this->makeBill($t, $this->makeHousehold($t, $name), $fund, '2026-11');
        }

        return [$t, $pengurus, $petugas, $bills];
    }

    private function submit(string $uuid, int $amount, ?string $note = null)
    {
        return $this->postJson('/api/kas/handovers', array_filter([
            'handed_amount' => $amount,
            'client_uuid' => $uuid,
            'note' => $note,
        ], fn ($v) => $v !== null));
    }

    public function test_submit_counts_only_own_valid_payments(): void
    {
        [$t, $pengurus, $a, $bills] = $this->world();
        $b = $this->makeUser($t, 'petugas_kas');

        $this->payAs($a, $bills[0]);
        $this->payAs($a, $bills[1]);
        $this->payAs($b, $bills[2]);
        $voidedId = $this->payAs($a, $bills[3]);

        Sanctum::actingAs($pengurus);
        $this->postJson("/api/kas/payments/{$voidedId}/void", ['reason' => 'Salah catat'])->assertOk();

        Sanctum::actingAs($a);
        $this->getJson('/api/kas/handovers/summary')->assertOk()
            ->assertJsonPath('count', 2)->assertJsonPath('amount', 100000);

        $this->submit((string) Str::uuid(), 100000)->assertCreated()
            ->assertJsonPath('handover.expected_amount', 100000)
            ->assertJsonPath('handover.difference', 0)
            ->assertJsonPath('handover.status', 'submitted');

        $this->assertSame(2, $this->inTenant($t, fn () => CashPayment::whereNotNull('cash_handover_id')->count()));
        $this->getJson('/api/kas/handovers/summary')->assertJsonPath('count', 0);
    }

    public function test_difference_requires_a_note(): void
    {
        [, , $a, $bills] = $this->world();
        $this->payAs($a, $bills[0]);

        $this->submit((string) Str::uuid(), 40000)->assertStatus(422)->assertJsonValidationErrors('note');

        $this->submit((string) Str::uuid(), 40000, 'Kurang 10 ribu, menyusul')->assertCreated()
            ->assertJsonPath('handover.difference', -10000);
    }

    public function test_same_client_uuid_is_idempotent(): void
    {
        [$t, , $a, $bills] = $this->world();
        $this->payAs($a, $bills[0]);
        $uuid = (string) Str::uuid();

        $this->submit($uuid, 50000)->assertCreated();
        $this->submit($uuid, 50000)->assertOk();

        $this->assertSame(1, $this->inTenant($t, fn () => \App\Models\CashHandover::count()));
    }

    public function test_nothing_to_hand_over_is_rejected(): void
    {
        [, , $a] = $this->world();
        Sanctum::actingAs($a);

        $this->submit((string) Str::uuid(), 0)->assertStatus(422);
    }

    public function test_payment_in_handover_cannot_be_voided_until_rejected(): void
    {
        [, $pengurus, $a, $bills] = $this->world();
        $paymentId = $this->payAs($a, $bills[0]);
        $handoverId = $this->submit((string) Str::uuid(), 50000)->json('handover.id');

        Sanctum::actingAs($pengurus);
        $this->postJson("/api/kas/payments/{$paymentId}/void", ['reason' => 'Coba batalkan'])->assertStatus(409);

        $this->postJson("/api/kas/handovers/{$handoverId}/reject", ['review_note' => 'Uang belum diterima'])
            ->assertOk()->assertJsonPath('handover.status', 'rejected');

        $this->postJson("/api/kas/payments/{$paymentId}/void", ['reason' => 'Salah catat'])->assertOk();
    }

    public function test_collector_cannot_verify_and_pengurus_cannot_verify_own_handover(): void
    {
        [$t, $pengurus, $a, $bills] = $this->world();
        $this->payAs($a, $bills[0]);
        $handoverA = $this->submit((string) Str::uuid(), 50000)->json('handover.id');

        $this->postJson("/api/kas/handovers/{$handoverA}/verify")->assertForbidden();

        $this->payAs($pengurus, $bills[1]);
        $own = $this->submit((string) Str::uuid(), 50000)->json('handover.id');
        $this->postJson("/api/kas/handovers/{$own}/verify")->assertForbidden();

        $other = $this->makeUser($t, 'pengurus');
        Sanctum::actingAs($other);
        $this->postJson("/api/kas/handovers/{$own}/verify")->assertOk()->assertJsonPath('handover.status', 'verified');
        $this->postJson("/api/kas/handovers/{$own}/verify")->assertStatus(409);
    }

    public function test_verifying_a_handover_with_difference_needs_a_review_note(): void
    {
        [$t, , $a, $bills] = $this->world();
        $this->payAs($a, $bills[0]);
        $id = $this->submit((string) Str::uuid(), 40000, 'Kurang, menyusul')->json('handover.id');

        $reviewer = $this->makeUser($t, 'pengurus');
        Sanctum::actingAs($reviewer);

        $this->postJson("/api/kas/handovers/{$id}/verify")->assertStatus(422)->assertJsonValidationErrors('review_note');
        $this->postJson("/api/kas/handovers/{$id}/verify", ['review_note' => 'Sisa dibayar besok'])
            ->assertOk()->assertJsonPath('handover.verified_by', null);
    }
}

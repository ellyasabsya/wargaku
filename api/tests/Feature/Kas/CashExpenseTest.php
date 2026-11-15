<?php

namespace Tests\Feature\Kas;

use App\Models\CashExpense;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CashExpenseTest extends TestCase
{
    use RefreshDatabase, KasHelpers;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-11-15 10:00:00');
        Storage::fake('local');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function payload(array $extra = []): array
    {
        return $extra + ['amount' => 30000, 'category' => 'Kebersihan', 'spent_on' => '2026-11-10', 'description' => 'Beli sapu'];
    }

    public function test_pengurus_records_an_expense_with_proof(): void
    {
        $t = $this->makeTenant();
        Sanctum::actingAs($this->makeUser($t, 'pengurus'));

        $res = $this->post('/api/kas/expenses', $this->payload([
            'proof' => UploadedFile::fake()->create('nota.pdf', 100, 'application/pdf'),
        ]), ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('has_proof', true);

        $path = $this->inTenant($t, fn () => CashExpense::first()->proof_path);
        Storage::disk('local')->assertExists($path);

        $this->get('/api/kas/expenses/' . $res->json('id') . '/proof')->assertOk();
        $this->getJson('/api/kas/expenses?period=2026-11')->assertOk()->assertJsonPath('summary.valid_total', 30000);
    }

    public function test_petugas_cannot_touch_expenses(): void
    {
        $t = $this->makeTenant();
        Sanctum::actingAs($this->makeUser($t, 'petugas_kas'));

        $this->postJson('/api/kas/expenses', $this->payload())->assertForbidden();
        $this->getJson('/api/kas/expenses')->assertForbidden();
    }

    public function test_void_needs_a_reason_and_works_once(): void
    {
        $t = $this->makeTenant();
        Sanctum::actingAs($this->makeUser($t, 'pengurus'));
        $id = $this->postJson('/api/kas/expenses', $this->payload())->assertCreated()->json('id');

        $this->postJson("/api/kas/expenses/{$id}/void")->assertStatus(422);
        $this->postJson("/api/kas/expenses/{$id}/void", ['reason' => 'Dobel input'])->assertOk()->assertJsonPath('status', 'void');
        $this->postJson("/api/kas/expenses/{$id}/void", ['reason' => 'Dobel input'])->assertStatus(409);
        $this->getJson('/api/kas/expenses')->assertJsonPath('summary.valid_total', 0);
    }

    public function test_future_date_and_non_positive_amount_are_rejected(): void
    {
        $t = $this->makeTenant();
        Sanctum::actingAs($this->makeUser($t, 'pengurus'));

        $this->postJson('/api/kas/expenses', $this->payload(['spent_on' => '2026-12-31']))
            ->assertStatus(422)->assertJsonValidationErrors('spent_on');
        $this->postJson('/api/kas/expenses', $this->payload(['amount' => 0]))
            ->assertStatus(422)->assertJsonValidationErrors('amount');
    }
}

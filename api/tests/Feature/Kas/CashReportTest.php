<?php

namespace Tests\Feature\Kas;

use App\Models\CashExpense;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CashReportTest extends TestCase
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

    public function test_ledger_csv_has_running_balance_and_is_pengurus_only(): void
    {
        $t = $this->makeTenant();
        $pengurus = $this->makeUser($t, 'pengurus');
        $petugas = $this->makeUser($t, 'petugas_kas');
        $bill = $this->makeBill($t, $this->makeHousehold($t, 'Budi'), $this->makeFund($t), '2026-11');

        $this->payAs($petugas, $bill);
        $this->inTenant($t, fn () => CashExpense::create([
            'amount' => 20000, 'category' => 'Kebersihan', 'spent_on' => '2026-11-12', 'recorded_by' => $pengurus->id,
        ]));

        $this->getJson('/api/kas/reports/ledger.csv')->assertForbidden();

        Sanctum::actingAs($pengurus);
        $csv = $this->get('/api/kas/reports/ledger.csv?from=2026-11-01&to=2026-11-30')
            ->assertOk()->streamedContent();

        $this->assertStringContainsString('Pemasukan', $csv);
        $this->assertStringContainsString('Pengeluaran', $csv);
        $this->assertStringContainsString(';30000', $csv); // 50000 - 20000
    }

    public function test_collection_csv_neutralises_spreadsheet_formulas(): void
    {
        $t = $this->makeTenant();
        $this->makeBill($t, $this->makeHousehold($t, '=HYPERLINK(1)'), $this->makeFund($t), '2026-11');

        Sanctum::actingAs($this->makeUser($t, 'pengurus'));
        $csv = $this->get('/api/kas/reports/collection.csv?period=2026-11')->assertOk()->streamedContent();

        $this->assertStringContainsString("'=HYPERLINK(1)", $csv);
        $this->assertStringContainsString('Belum Bayar', $csv);
    }
}

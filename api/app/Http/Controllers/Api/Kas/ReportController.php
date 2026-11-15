<?php

namespace App\Http\Controllers\Api\Kas;

use App\Http\Controllers\Controller;
use App\Models\CashBill;
use App\Models\CashExpense;
use App\Models\CashPayment;
use App\Support\CashPeriod;
use App\Support\CsvExport;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ReportController extends Controller
{
    // Rekap tagihan satu periode: satu baris per KK x jenis iuran.
    public function collection(Request $request)
    {
        $v = $request->validate(['period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/']]);
        [$year, $month] = CashPeriod::parse($v['period']);

        $labels = [CashBill::PAID => 'Lunas', CashBill::UNPAID => 'Belum Bayar', CashBill::VOID => 'Dibatalkan'];
        $rows = [];

        CashBill::where('period_year', $year)->where('period_month', $month)
            ->with(['household:id,head_name,address,kk_number', 'fund:id,name', 'activePayment.receiver:id,name'])
            ->orderBy('id')
            ->chunkById(200, function ($chunk) use (&$rows, $labels) {
                foreach ($chunk as $b) {
                    $rows[] = [
                        $b->household?->head_name,
                        $b->household?->address,
                        $b->household?->kk_number,
                        $b->fund?->name,
                        $b->periodKey(),
                        $b->amount,
                        $labels[$b->status] ?? $b->status,
                        $b->activePayment?->paid_at?->format('Y-m-d H:i'),
                        $b->activePayment?->receiver?->name,
                    ];
                }
            });

        usort($rows, fn ($a, $b) => [$a[0], $a[3]] <=> [$b[0], $b[3]]);

        return CsvExport::download(
            'tagihan-' . CashPeriod::label($year, $month) . '.csv',
            ['Kepala Keluarga', 'Alamat', 'No KK', 'Jenis Iuran', 'Periode', 'Nominal', 'Status', 'Dibayar Pada', 'Petugas'],
            $rows
        );
    }

    // Buku kas: pemasukan dan pengeluaran sah berurutan, dengan saldo berjalan.
    public function ledger(Request $request)
    {
        $v = $request->validate([
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
        ]);

        $from = $v['from'] ?? now()->startOfMonth()->toDateString();
        $to = $v['to'] ?? now()->toDateString();

        if (Carbon::parse($from)->diffInDays(Carbon::parse($to)) > 366) {
            abort(422, 'Rentang laporan maksimal 366 hari.');
        }

        $balance = (int) CashPayment::whereNull('voided_at')->whereDate('paid_at', '<', $from)->sum('amount')
            - (int) CashExpense::whereNull('voided_at')->whereDate('spent_on', '<', $from)->sum('amount');

        $entries = [];

        CashPayment::whereNull('voided_at')->whereDate('paid_at', '>=', $from)->whereDate('paid_at', '<=', $to)
            ->with(['bill.household:id,head_name', 'bill.fund:id,name'])
            ->get()
            ->each(function (CashPayment $p) use (&$entries) {
                $entries[] = [
                    'date' => $p->paid_at->toDateString(),
                    'order' => 0,
                    'id' => $p->id,
                    'type' => 'Pemasukan',
                    'text' => trim(($p->bill?->fund?->name ?? 'Iuran') . ' ' . ($p->bill?->periodKey() ?? '') . ' - ' . ($p->bill?->household?->head_name ?? '')),
                    'in' => $p->amount,
                    'out' => 0,
                ];
            });

        CashExpense::whereNull('voided_at')->whereDate('spent_on', '>=', $from)->whereDate('spent_on', '<=', $to)
            ->get()
            ->each(function (CashExpense $e) use (&$entries) {
                $entries[] = [
                    'date' => $e->spent_on->toDateString(),
                    'order' => 1,
                    'id' => $e->id,
                    'type' => 'Pengeluaran',
                    'text' => trim($e->category . ($e->description ? ' - ' . $e->description : '')),
                    'in' => 0,
                    'out' => $e->amount,
                ];
            });

        usort($entries, fn ($a, $b) => [$a['date'], $a['order'], $a['id']] <=> [$b['date'], $b['order'], $b['id']]);

        $rows = [[$from, 'Saldo awal', '', 0, 0, $balance]];
        foreach ($entries as $e) {
            $balance += $e['in'] - $e['out'];
            $rows[] = [$e['date'], $e['type'], $e['text'], $e['in'], $e['out'], $balance];
        }

        return CsvExport::download(
            "buku-kas-{$from}-sd-{$to}.csv",
            ['Tanggal', 'Jenis', 'Keterangan', 'Masuk', 'Keluar', 'Saldo'],
            $rows
        );
    }
}

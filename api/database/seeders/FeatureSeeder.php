<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class FeatureSeeder extends Seeder
{
    public function run(): void
    {
        $features = [
            ['dashboard',  'Dashboard ringkasan',            null,      null,                 1],
            ['warga',      'Data warga & kartu keluarga',    null,      null,                 2],
            ['surat',      'Pengajuan & persetujuan surat',  null,      null,                 3],
            ['surat_pdf',  'Surat PDF siap cetak',           null,      null,                 4],
            ['keuangan',   'Tagihan iuran dan kas RT',       null,      null,                 5],
            ['ocr_kk',     'Scan KK otomatis (OCR)',     'bulanan', 'KK',               6],
            ['surat_template', 'Template surat & formulir online', null, null, 7],
            ['scan_template', 'Scan surat contoh (AI)', 'bulanan', 'surat', 8],
        ];

        foreach ($features as [$key, $label, $unit, $unitLabel, $order]) {
            DB::table('features')->updateOrInsert(
                ['key' => $key],
                [
                    'label' => $label,
                    'limit_unit' => $unit,
                    'limit_label' => $unitLabel,
                    'sort_order' => $order,
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );
        }
    }
}

<?php

namespace Database\Seeders;

use App\Models\Feature;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Tenant;
use Illuminate\Database\Seeder;

class FeatureSeeder extends Seeder
{
    public function run(): void
    {
        $catalog = [
            ['key' => 'dashboard', 'label' => 'Dashboard ringkasan RT', 'limit_unit' => null, 'limit_label' => null, 'sort_order' => 1],
            ['key' => 'warga', 'label' => 'Pendataan warga dan keluarga', 'limit_unit' => 'total', 'limit_label' => 'KK', 'sort_order' => 2],
            ['key' => 'ocr_kk', 'label' => 'Scan KK otomatis (OCR)', 'limit_unit' => 'bulanan', 'limit_label' => 'scan', 'sort_order' => 3],
            ['key' => 'surat', 'label' => 'Administrasi surat menyurat', 'limit_unit' => 'bulanan', 'limit_label' => 'surat', 'sort_order' => 4],
            ['key' => 'surat_pdf', 'label' => 'Cetak surat ke PDF', 'limit_unit' => null, 'limit_label' => null, 'sort_order' => 5],
            ['key' => 'keuangan', 'label' => 'Iuran dan kas lingkungan', 'limit_unit' => null, 'limit_label' => null, 'sort_order' => 6],
        ];

        $ids = [];
        foreach ($catalog as $row) {
            $ids[$row['key']] = Feature::updateOrCreate(['key' => $row['key']], $row)->id;
        }

        $basic = Plan::where('slug', 'basic')->first();
        $pro = Plan::where('slug', 'professional')->first();

        if ($basic) {
            $basic->features()->sync([
                $ids['dashboard'] => ['quota' => null],
                $ids['warga'] => ['quota' => 50],
                $ids['surat'] => ['quota' => 20],
                $ids['surat_pdf'] => ['quota' => null],
                $ids['keuangan'] => ['quota' => null],
            ]);
            $basic->update(['highlights' => ['Panduan penggunaan standar']]);
        }

        if ($pro) {
            $pro->features()->sync([
                $ids['dashboard'] => ['quota' => null],
                $ids['warga'] => ['quota' => null],
                $ids['ocr_kk'] => ['quota' => 30],
                $ids['surat'] => ['quota' => null],
                $ids['surat_pdf'] => ['quota' => null],
                $ids['keuangan'] => ['quota' => null],
            ]);
            $pro->update(['highlights' => [
                'Pendampingan setup awal organisasi RT',
                'Bantuan migrasi data warga dari Excel saat onboarding',
                'Pelatihan online awal untuk pengurus',
                'Dukungan bantuan dengan prioritas',
                'Konsultasi penggunaan pada masa awal',
            ]]);
        }

        if ($pro) {
            foreach (Tenant::all() as $tenant) {
                if (! Subscription::where('tenant_id', $tenant->id)->exists()) {
                    Subscription::create([
                        'tenant_id' => $tenant->id,
                        'plan_id' => $pro->id,
                        'status' => 'active',
                        'starts_at' => now(),
                    ]);
                }
            }
        }
    }
}

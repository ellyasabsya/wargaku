<?php

namespace Database\Seeders;

use App\Models\Plan;
use Illuminate\Database\Seeder;

class PlanSeeder extends Seeder
{
    public function run(): void
    {
        Plan::firstOrCreate(['slug' => 'basic'], [
            'name' => 'Basic',
            'description' => 'Untuk RT yang ingin mengelola administrasi sendiri dengan fitur inti yang praktis dan terjangkau.',
            'price' => null,
            'billing_period' => 'monthly',
            'features' => [
                'Pendataan warga dan keluarga',
                'Administrasi surat menyurat',
                'Pencatatan keuangan lingkungan',
                'Dashboard administrasi RT',
                'Panduan penggunaan standar',
            ],
            'is_active' => true,
            'is_featured' => false,
            'sort_order' => 1,
        ]);

        Plan::firstOrCreate(['slug' => 'professional'], [
            'name' => 'Professional',
            'description' => 'Untuk RT yang ingin dibantu saat memulai, memindahkan data, dan melatih pengurus.',
            'price' => null,
            'billing_period' => 'monthly',
            'features' => [
                'Semua fitur dalam paket Basic',
                'Pendampingan setup awal organisasi RT',
                'Bantuan migrasi data warga dari Excel saat onboarding',
                'Pelatihan online awal untuk pengurus',
                'Dukungan bantuan dengan prioritas',
                'Konsultasi penggunaan pada masa awal',
            ],
            'is_active' => true,
            'is_featured' => true,
            'sort_order' => 2,
        ]);
    }
}

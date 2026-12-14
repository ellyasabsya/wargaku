<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Household;

class DashboardController extends Controller
{
    public function summary()
    {
        $tid = request()->user()->tenant_id;
        $totalKeluarga = Household::where('tenant_id', $tid)->count();
        $totalWarga = \App\Models\Resident::where('tenant_id', $tid)
            ->whereNotIn('resident_status', ['Pindah', 'Meninggal Dunia'])->count();

        return response()->json([
            'total_keluarga' => $totalKeluarga,
            'total_warga' => $totalWarga,
            'total_surat' => \App\Models\LetterSubmission::where('tenant_id', $tid)->where('status', 'disetujui')->count(),
            'chart_data' => [
                ['name' => 'Jan', 'warga' => 120],
                ['name' => 'Feb', 'warga' => 150],
                ['name' => 'Mar', 'warga' => 180],
                ['name' => 'Apr', 'warga' => 170],
                ['name' => 'Mei', 'warga' => 210],
                ['name' => 'Jun', 'warga' => 250],
                ['name' => 'Jul', 'warga' => 280],
            ],
            'recent_activities' => [
                ['id' => 1, 'type' => 'kk', 'title' => 'Pendataan KK Baru', 'desc' => 'Bpk. Budi (Blok A/12)', 'time' => '10 menit lalu'],
                ['id' => 2, 'type' => 'surat', 'title' => 'Pengajuan Surat Domisili', 'desc' => 'Ibu Siti (Blok C/04)', 'time' => '2 jam lalu'],
                ['id' => 3, 'type' => 'kk', 'title' => 'Verifikasi KK Selesai', 'desc' => 'Bpk. Andi (Blok B/03)', 'time' => '5 jam lalu'],
            ]
        ]);
    }
}

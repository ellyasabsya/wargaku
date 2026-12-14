<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\EntitlementService;
use App\Services\GeminiKkScanner;
use Illuminate\Http\Request;
use RuntimeException;

class OcrController extends Controller
{
    public function scan(Request $request)
    {
        $request->validate(
            ['image' => 'required|file|mimes:jpg,jpeg,png|max:5120'],
            [
                'image.required' => 'Pilih foto KK terlebih dahulu.',
                'image.mimes' => 'Foto harus berformat JPG atau PNG.',
                'image.max' => 'Foto terlalu besar, maksimal 5 MB.',
                'image.uploaded' => 'Foto gagal diunggah. Ukurannya mungkin melebihi batas server.',
            ]
        );

        set_time_limit(120);
        // Scan ulang dengan nomor yang sama (misalnya setelah halaman dimuat ulang) memakai hasil
        // yang sudah ada dan tidak memotong kuota lagi.
        $scanId = preg_replace('/[^A-Za-z0-9_-]/', '', substr((string) $request->input('scan_id', ''), 0, 64));
        $kunciHasil = $scanId !== '' ? 'scan-hasil:kk:' . (int) $request->user()->tenant_id . ':' . $scanId : null;
        if ($kunciHasil) {
            $tersimpan = \Illuminate\Support\Facades\Cache::get($kunciHasil);
            if ($tersimpan) {
                return response()->json($tersimpan);
            }
            if (! \Illuminate\Support\Facades\Cache::add($kunciHasil . ':proses', 1, 150)) {
                return response()->json(['message' => 'Scan sedang diproses.', 'status' => 'processing'], 202);
            }
            register_shutdown_function(fn () => \Illuminate\Support\Facades\Cache::forget($kunciHasil . ':proses'));
        }


        // Kuota dipesan dulu, ditolak (403) bila kuota bulan ini sudah habis.
        // Super admin tanpa RT tidak dihitung.
        $tenantId = (int) $request->user()->tenant_id;
        $entitlements = app(EntitlementService::class);
        $quota = $tenantId ? $entitlements->reserveUse($tenantId, 'ocr_kk') : null;
        $berhasil = false;

        try {
            $data = app(GeminiKkScanner::class)->scan($request->file('image'));
            $berhasil = true;
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        } finally {
            // Scan yang gagal tidak memakan kuota.
            if ($tenantId && ! $berhasil) {
                $entitlements->releaseUse($tenantId, 'ocr_kk');
            }
        }

        $hasil = ['data' => $data, 'quota' => $quota];
        if ($kunciHasil) {
            \Illuminate\Support\Facades\Cache::put($kunciHasil, $hasil, 3600);
        }

        return response()->json($hasil);
    }
}

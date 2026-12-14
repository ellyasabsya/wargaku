<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class GeminiClient
{
    // Status yang biasanya sementara, layak dicoba lagi.
    private const SEMENTARA = [429, 500, 502, 503, 504];

    // Batas seluruh percobaan (detik), di bawah set_time_limit(120).
    private const BATAS = 100;

    public static function generate(array $payload, int $timeout): Response
    {
        $key = config('services.gemini.key');
        $utama = config('services.gemini.model');
        $cadangan = config('services.gemini.fallback_model');

        // [model, jeda sebelum mencoba]
        $rencana = [[$utama, 0], [$utama, 2], [$utama, 5]];
        if ($cadangan && $cadangan !== $utama) {
            $rencana[] = [$cadangan, 1];
        }

        $mulai = microtime(true);
        $status = 0;

        foreach ($rencana as [$model, $jeda]) {
            $sisa = (int) (self::BATAS - (microtime(true) - $mulai) - $jeda);
            if ($sisa < 10) {
                break;
            }
            if ($jeda) {
                sleep($jeda);
            }

            try {
                $response = Http::withHeaders(['x-goog-api-key' => $key])
                    ->timeout(min($timeout, $sisa))
                    ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", $payload);
            } catch (ConnectionException $e) {
                throw new RuntimeException('Tidak bisa terhubung ke layanan scan. Periksa internet lalu coba lagi.');
            }

            if ($response->successful()) {
                return $response;
            }

            // Hanya status, tanpa isi respons: bisa memuat data pribadi.
            $status = $response->status();
            Log::info("Gemini {$model} menjawab HTTP {$status}.");

            // Model cadangan tetap dicoba untuk status sementara saja.
            if (! in_array($status, self::SEMENTARA, true)) {
                throw new RuntimeException("Gemini menolak permintaan (HTTP {$status}).");
            }
        }

        throw new RuntimeException("Layanan scan sedang sibuk (HTTP {$status}). Coba lagi beberapa menit lagi atau isi manual.");
    }
}

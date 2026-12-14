<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiKkScanner
{
    private const HEAD = ['kk_number', 'head_name', 'address', 'rt', 'rw', 'village', 'district', 'city', 'province', 'postal_code'];

    private const MEMBER = [
        'name', 'nik', 'gender', 'birth_place', 'birth_date', 'religion', 'education', 'occupation',
        'marital_status', 'marriage_date', 'relation', 'citizenship', 'passport_number', 'kitas_number',
        'father_name', 'mother_name',
    ];

    public function scan(UploadedFile $file): array
    {
        $key = config('services.gemini.key');
        $model = config('services.gemini.model');
        if (! $key || ! $model) {
            throw new RuntimeException('Layanan scan belum dikonfigurasi.');
        }

        $payload = [
            'contents' => [[
                'parts' => [
                    ['text' => $this->prompt()],
                    ['inline_data' => [
                        'mime_type' => $file->getMimeType(),
                        'data' => base64_encode($file->get()),
                    ]],
                ],
            ]],
            'generationConfig' => [
                'temperature' => 0.1,
                'responseMimeType' => 'application/json',
            ],
        ];

        $response = GeminiClient::generate($payload, 90);

        $text = (string) data_get($response->json(), 'candidates.0.content.parts.0.text', '');
        $text = trim(preg_replace('/^```(?:json)?|```$/m', '', $text));
        $raw = json_decode($text, true);

        if (! is_array($raw)) {
            throw new RuntimeException('Hasil baca bukan JSON yang valid. Coba foto yang lebih jelas dan tegak.');
        }

        return $this->clean($raw);
    }

    private function str($v, int $max = 255): string
    {
        return is_scalar($v) ? mb_substr(trim((string) $v), 0, $max) : '';
    }

    private function clean(array $raw): array
    {
        $out = [];
        foreach (self::HEAD as $k) {
            $out[$k] = $this->str($raw[$k] ?? '', $k === 'address' ? 1000 : 255);
        }
        $out['kk_number'] = substr(preg_replace('/\D/', '', $out['kk_number']), 0, 16);
        $out['postal_code'] = substr(preg_replace('/\D/', '', $out['postal_code']), 0, 5);
        $out['rt'] = substr(preg_replace('/\D/', '', $out['rt']), 0, 3);
        $out['rw'] = substr(preg_replace('/\D/', '', $out['rw']), 0, 3);

        $members = [];
        foreach (array_slice((array) ($raw['members'] ?? []), 0, 40) as $m) {
            if (! is_array($m)) {
                continue;
            }
            $row = [];
            foreach (self::MEMBER as $k) {
                $row[$k] = $this->str($m[$k] ?? '');
            }
            $row['nik'] = substr(preg_replace('/\D/', '', $row['nik']), 0, 16);
            if ($row['name'] === '' && $row['nik'] === '') {
                continue;
            }
            $members[] = $row;
        }
        $out['members'] = $members;

        if ($out['head_name'] === '') {
            foreach ($members as $m) {
                if (strcasecmp($m['relation'], 'Kepala Keluarga') === 0) {
                    $out['head_name'] = $m['name'];
                    break;
                }
            }
        }

        return $out;
    }

    private function prompt(): string
    {
        return <<<'PROMPT'
Kamu membaca foto Kartu Keluarga (KK) Indonesia. Foto bisa miring atau terputar; baca sesuai orientasi yang benar.
Keluarkan HANYA satu objek JSON dengan bentuk:
{"kk_number":"","head_name":"","address":"","rt":"","rw":"","village":"","district":"","city":"","province":"","postal_code":"","members":[{"name":"","nik":"","gender":"","birth_place":"","birth_date":"","religion":"","education":"","occupation":"","marital_status":"","marriage_date":"","relation":"","citizenship":"","passport_number":"","kitas_number":"","father_name":"","mother_name":""}]}

Aturan:
1. kk_number dan nik hanya angka, 16 digit. Jika tidak yakin, kosongkan, jangan menebak angka.
2. head_name adalah nama Kepala Keluarga. address hanya nama jalan atau dusun tanpa RT/RW, kelurahan, kecamatan.
3. rt dan rw hanya angka tanpa nol di depan yang tidak perlu. village = Desa/Kelurahan, district = Kecamatan, city = Kabupaten/Kota, province = Provinsi.
4. gender salah satu: "Laki-laki" atau "Perempuan".
5. birth_date dan marriage_date format YYYY-MM-DD. Jika tidak terbaca, kosongkan.
6. religion salah satu: Islam, Kristen, Katolik, Hindu, Budha, Konghucu. marital_status salah satu: Belum Kawin, Kawin, Cerai Hidup, Cerai Mati. relation salah satu: Kepala Keluarga, Suami, Istri, Anak, Menantu, Cucu, Orang Tua, Mertua, Famili Lain, Pembantu, Lainnya.
7. education ditulis seperti di KK, misalnya "Tamat SD/Sederajat", "SLTA/Sederajat", "Diploma IV/Strata I".
8. citizenship "WNI" atau "WNA". passport_number dan kitas_number hanya diisi jika ada di dokumen.
9. Satu baris tabel anggota keluarga menjadi satu objek di members, urut seperti di KK.
10. Jika bagian tidak terbaca, isi string kosong. Jangan mengarang data.
PROMPT;
    }
}

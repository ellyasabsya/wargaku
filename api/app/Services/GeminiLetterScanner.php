<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiLetterScanner
{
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
                'temperature' => 0.2,
                'responseMimeType' => 'application/json',
            ],
        ];

        $response = GeminiClient::generate($payload, 60);

        $text = (string) data_get($response->json(), 'candidates.0.content.parts.0.text', '');
        $text = trim(preg_replace('/^```(?:json)?|```$/m', '', $text));
        $result = json_decode($text, true);

        if (! is_array($result)) {
            throw new RuntimeException('Hasil baca bukan JSON yang valid.');
        }

        return $result;
    }

    private function prompt(): string
    {
        return <<<'PROMPT'
Kamu membaca foto atau PDF contoh surat RT/RW di Indonesia lalu mengubahnya menjadi template surat.
Keluarkan HANYA satu objek JSON dengan bentuk:
{"name":"nama template","schema":{"fields":[{"key":"nama_lengkap","label":"Nama Lengkap","type":"text","required":true,"options":null}]},"layout":{"blocks":[{"type":"kop"},{"type":"title","text":"SURAT KETERANGAN"},{"type":"paragraph","text":"Yang bertanda tangan di bawah ini ... menerangkan bahwa {{nama_lengkap}} ..."},{"type":"fields_table"},{"type":"signature"}]}}

Aturan:
1. key hanya huruf kecil a-z, angka, dan underscore, diawali huruf, maksimal 40 karakter, tidak boleh kembar.
2. type salah satu dari: text, textarea, date, select, radio, checkbox. Untuk select atau radio, isi options (daftar teks). Selain itu options null.
3. Bagian yang berbeda untuk tiap pemohon (nama, NIK, tempat/tanggal lahir, alamat, pekerjaan, keperluan) dijadikan field, lalu diganti placeholder {{key}} di teks.
4. Data yang disediakan sistem TIDAK boleh dibuat field. Pakai langsung sebagai placeholder: {{nomor_surat}}, {{tanggal_surat}}, {{rt}}, {{rw}}, {{kelurahan}}, {{kecamatan}}, {{kota}}, {{provinsi}}, {{alamat_rt}}, {{penandatangan}}, {{jabatan_penandatangan}}.
5. Jenis blok hanya: kop (tanpa text), title, paragraph, fields_table (tanpa text), signature (tanpa text). Ikuti urutan pada surat contoh.
6. Teks tetap (kalimat pembuka, penutup) disalin apa adanya. Jangan menyalin data pribadi nyata ke hasil; ganti dengan placeholder.
7. Jika bagian surat tidak terbaca, lewati. Jangan mengarang isi.
8. Placeholder hanya boleh memakai key dari fields atau data sistem di aturan 4.
PROMPT;
    }
}

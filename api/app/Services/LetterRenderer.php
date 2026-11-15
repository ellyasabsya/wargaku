<?php

namespace App\Services;

use App\Models\LetterSubmission;
use App\Models\LetterTemplateVersion;
use App\Models\Tenant;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;

class LetterRenderer
{
    public function pdf(LetterSubmission $s, LetterTemplateVersion $v, Tenant $t, string $number, string $code, Carbon $date): string
    {
        return Pdf::loadHTML($this->html($s, $v, $t, $number, $code, $date))
            ->setPaper('a4', 'portrait')
            ->output();
    }

    public function html(LetterSubmission $s, LetterTemplateVersion $v, Tenant $t, string $number, string $code, Carbon $date): string
    {
        $tanggal = $date->copy()->locale('id')->translatedFormat('j F Y');
        $values = $this->values($s, $v, $t, $number, $tanggal);

        $body = '';
        foreach ($v->layout['blocks'] ?? [] as $block) {
            $text = $this->fill((string) ($block['text'] ?? ''), $values);

            $body .= match ($block['type'] ?? '') {
                'kop' => $this->kop($t),
                'title' => '<h2 class="title">' . $this->esc($text) . '</h2>',
                'paragraph' => '<p>' . $this->esc($text) . '</p>',
                'fields_table' => $this->fieldsTable($s, $v),
                'signature' => $this->signature($t, $tanggal),
                default => '',
            };
        }

        $base = rtrim((string) env('FRONTEND_URL', config('app.url')), '/');
        $foot = 'Nomor surat: ' . $number . ' | Kode verifikasi: ' . $code
            . ' | Periksa keaslian di ' . $base . '/verifikasi/' . $code;

        return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>'
            . 'body{font-family:"Times New Roman",serif;font-size:12pt;line-height:1.5;margin:0}'
            . '.kop{text-align:center;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:16px}'
            . '.kop-sub{font-size:11pt}.kop-name{font-size:15pt;font-weight:bold}.kop-addr{font-size:10pt}'
            . '.title{text-align:center;text-decoration:underline;font-size:13pt;margin:12px 0}'
            . 'table.fields td{padding:2px 6px;vertical-align:top}'
            . '.sign{margin-left:55%;width:45%;text-align:center;margin-top:24px}'
            . '.sign-space{height:70px}.sign-name{font-weight:bold;text-decoration:underline}'
            . 'table.sign2{width:100%;margin-top:24px;border-collapse:collapse}'
            . 'table.sign2 td{width:50%;text-align:center;vertical-align:top;padding:0 8px}'
            . '.foot{position:fixed;bottom:0;left:0;right:0;font-size:8pt;color:#444;text-align:center}'
            . '</style></head><body>' . $body . '<div class="foot">' . e($foot) . '</div></body></html>';
    }

    private function values(LetterSubmission $s, LetterTemplateVersion $v, Tenant $t, string $number, string $tanggal): array
    {
        $values = [];
        foreach ($v->schema['fields'] ?? [] as $field) {
            $values[$field['key']] = $this->stringify(($s->data ?? [])[$field['key']] ?? '');
        }

        // Data sistem ditaruh terakhir supaya isian warga tidak bisa menimpanya.
        return array_merge($values, [
            'nomor_surat' => $number,
            'tanggal_surat' => $tanggal,
            'rt' => (string) $t->rt_number,
            'rw' => (string) $t->rw_number,
            'kelurahan' => (string) $t->village,
            'kecamatan' => (string) $t->district,
            'kota' => (string) $t->city,
            'provinsi' => (string) $t->province,
            'alamat_rt' => (string) $t->address,
            'penandatangan' => (string) $t->signer_name,
            'jabatan_penandatangan' => (string) $t->signer_title,
        ]);
    }

    private function fill(string $text, array $values): string
    {
        return preg_replace_callback('/\{\{\s*([a-z0-9_]+)\s*\}\}/i', fn ($m) => $values[$m[1]] ?? '', $text);
    }

    private function stringify(mixed $value): string
    {
        if (is_array($value)) {
            return implode(', ', array_map(fn ($x) => is_scalar($x) ? (string) $x : '', $value));
        }
        if (is_bool($value)) {
            return $value ? 'Ya' : 'Tidak';
        }

        return is_scalar($value) ? (string) $value : '';
    }

    // Semua teks lewat sini sebelum masuk HTML.
    private function esc(string $text): string
    {
        return nl2br(e($text));
    }

    private function kop(Tenant $t): string
    {
        $head = 'RT ' . ($t->rt_number ?: '-') . ' / RW ' . ($t->rw_number ?: '-');
        $addr = implode(', ', array_filter([
            $t->address,
            $t->village ? 'Kel. ' . $t->village : null,
            $t->district ? 'Kec. ' . $t->district : null,
            $t->city,
            $t->province,
            $t->postal_code,
        ]));

        return '<div class="kop"><div class="kop-sub">' . e(mb_strtoupper((string) $t->name)) . '</div>'
            . '<div class="kop-name">' . e($head) . '</div>'
            . '<div class="kop-addr">' . e($addr) . '</div></div>';
    }

    private function fieldsTable(LetterSubmission $s, LetterTemplateVersion $v): string
    {
        $rows = '';
        foreach ($v->schema['fields'] ?? [] as $field) {
            if (($field['type'] ?? '') === 'file') {
                continue;
            }
            $rows .= '<tr><td>' . e($field['label']) . '</td><td>: '
                . $this->esc($this->stringify(($s->data ?? [])[$field['key']] ?? '')) . '</td></tr>';
        }

        return '<table class="fields">' . $rows . '</table>';
    }

    private function signature(Tenant $t, string $tanggal): string
    {
        $rwTitle = $t->rw_signer_title ?: 'Ketua RW ' . ($t->rw_number ?: '');
        $rtTitle = $t->signer_title ?: 'Ketua RT ' . ($t->rt_number ?: '');
        $place = ($t->city ? $t->city . ', ' : '') . $tanggal;

        return '<table class="sign2"><tr>'
            . '<td><div>Mengetahui,</div><div>' . e(trim($rwTitle)) . '</div><div class="sign-space"></div>'
            . '<div class="sign-name">' . e($t->rw_signer_name ?: '..........') . '</div></td>'
            . '<td><div>' . e($place) . '</div><div>' . e(trim($rtTitle)) . '</div><div class="sign-space"></div>'
            . '<div class="sign-name">' . e($t->signer_name ?: '..........') . '</div></td>'
            . '</tr></table>';
    }
}

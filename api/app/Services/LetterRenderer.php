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
                'title' => $this->title($text),
                'paragraph' => $this->paragraph((string) ($block['text'] ?? ''), $values, $s, $v),
                'fields_table' => $this->fieldsTable($s, $v),
                'signature' => $this->signature($t, $tanggal),
                default => '',
            };
        }

        $base = rtrim((string) env('FRONTEND_URL', config('app.url')), '/');
        $foot = 'Nomor surat: ' . $number . ' | Kode verifikasi: ' . $code
            . ' | Periksa keaslian di ' . $base . '/verifikasi/' . $code;

        $qr = '';
        try {
            $uri = (new \Endroid\QrCode\Builder\Builder(data: $base . '/verifikasi/' . $code, size: 90, margin: 0))
                ->build()->getDataUri();
            $qr = '<img src="' . $uri . '" width="60" height="60" style="display:block;margin:0 auto 2px">';
        } catch (\Throwable $e) {
            report($e); // PDF tetap terbit tanpa QR
        }

        return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>'
            . 'body{font-family:"Times New Roman",serif;font-size:12pt;line-height:1.5;margin:0}'
            . '.kop{text-align:center;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:16px}'
            . '.kop-sub{font-size:11pt}.kop-name{font-size:15pt;font-weight:bold}.kop-addr{font-size:10pt}'
            . '.title{text-align:center;text-decoration:underline;font-weight:bold;letter-spacing:2px;font-size:13pt;margin:12px 0 2px}.subtitle{text-align:center;font-size:11pt;margin-bottom:14px}'
            . 'table.fields td{padding:2px 6px;vertical-align:top}table.fields td.lbl{width:30%}table.fields td.colon{width:8px;padding:2px 0}'
            . '.sign{margin-left:55%;width:45%;text-align:center;margin-top:24px}'
            . '.sign-space{height:70px}.sign-name{font-weight:bold;text-decoration:underline}'
            . 'table.sign2{width:100%;margin-top:24px;border-collapse:collapse}'
            . 'table.sign2 td{width:50%;text-align:center;vertical-align:top;padding:0 8px}'
            . '.foot{position:fixed;bottom:0;left:0;right:0;font-size:8pt;color:#444;text-align:center}'
            . '</style></head><body>' . $body . '<div class="foot">' . $qr . e($foot) . '</div></body></html>';
    }

    private function values(LetterSubmission $s, LetterTemplateVersion $v, Tenant $t, string $number, string $tanggal): array
    {
        $values = [];
        foreach ($v->schema['fields'] ?? [] as $field) {
            $values[$field['key']] = $this->display($field, ($s->data ?? [])[$field['key']] ?? '');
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

    // Isian bertipe date dicetak sebagai "1 Maret 2026", bukan 2026-03-01.
    private function display(array $field, mixed $value): string
    {
        $text = $this->stringify($value);
        if (($field['type'] ?? '') === 'date' && preg_match('/^\d{4}-\d{2}-\d{2}/', $text)) {
            try {
                return Carbon::parse($text)->locale('id')->translatedFormat('j F Y');
            } catch (\Throwable $e) {
                return $text;
            }
        }

        return $text;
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

        $style = \App\Support\KopStyle::resolve($t->letterhead_style);
        $m = \App\Support\KopStyle::SCALE[$style['scale']];
        $pt = fn ($n) => (round($n * $m * 2) / 2) . 'pt';

        if ($style['model'] === 'resmi') {
            return $this->kopResmi($t, $style, $pt);
        }
        $org = $style['show_org']
            ? '<div class="kop-sub" style="font-size:' . $pt(11) . '">' . e(mb_strtoupper((string) $t->name)) . '</div>'
            : '';

        return '<div class="kop" style="text-align:' . $style['align'] . ';border-bottom:' . \App\Support\KopStyle::LINE[$style['line']] . '">' . $org
            . '<div class="kop-name" style="font-size:' . $pt(15) . '">' . e($head) . '</div>'
            . '<div class="kop-addr" style="font-size:' . $pt(10) . '">' . e($addr) . '</div></div>';
    }

    // Judul: baris pertama tebal bergaris bawah, baris berikutnya (mis. nomor) kecil di bawahnya.
    // Isian pilihan yang ditaruh sendirian di satu baris paragraf ({{key}}) dicetak sebagai kotak centang di sana.
    private function inlineKeys(LetterTemplateVersion $v): array
    {
        $choice = [];
        foreach ($v->schema['fields'] ?? [] as $f) {
            if (in_array($f['type'] ?? '', ['select', 'radio'], true) && ! empty($f['options'])) {
                $choice[$f['key']] = true;
            }
        }

        $keys = [];
        foreach ($v->layout['blocks'] ?? [] as $b) {
            if (($b['type'] ?? '') !== 'paragraph') {
                continue;
            }
            foreach (preg_split('/\R/u', (string) ($b['text'] ?? '')) as $line) {
                if (preg_match('/^\s*\{\{\s*([a-z0-9_]+)\s*\}\}\s*$/i', $line, $m) && isset($choice[$m[1]])) {
                    $keys[] = $m[1];
                }
            }
        }

        return $keys;
    }

    private function paragraph(string $raw, array $values, LetterSubmission $s, LetterTemplateVersion $v): string
    {
        $fields = [];
        foreach ($v->schema['fields'] ?? [] as $f) {
            $fields[$f['key']] = $f;
        }

        $out = '';
        $buf = [];
        $flush = function () use (&$out, &$buf) {
            if ($buf) {
                $out .= '<p>' . $this->esc(implode("\n", $buf)) . '</p>';
                $buf = [];
            }
        };

        foreach (preg_split('/\R/u', $raw) as $line) {
            // Awalan baris: >> rata kanan, >| di bawah kolom tanda tangan kanan, ^^ catatan kaki, ~ paragraf menjorok.
            if (preg_match('/^(>>|>\||\^\^|~)(.*)$/u', $line, $m)) {
                $flush();
                $text = $this->esc($this->fill(trim($m[2]), $values));
                $out .= match ($m[1]) {
                    '>>' => '<div style="text-align:right;margin:0 0 6px">' . $text . '</div>',
                    '>|' => '<div style="width:50%;margin:0 0 0 50%;text-align:center">' . $text . '</div>',
                    '^^' => '<div style="text-align:center;font-size:9pt;font-style:italic;margin-top:14px">' . $text . '</div>',
                    default => '<p style="text-indent:36pt">' . $text . '</p>',
                };
                continue;
            }

            $f = preg_match('/^\s*\{\{\s*([a-z0-9_]+)\s*\}\}\s*$/i', $line, $m) ? ($fields[$m[1]] ?? null) : null;

            if ($f && in_array($f['type'] ?? '', ['select', 'radio'], true) && ! empty($f['options'])) {
                $flush();
                $out .= '<div style="margin:4px 0 10px">'
                    . $this->checklist($f, $this->stringify(($s->data ?? [])[$f['key']] ?? ''), $this->stringify(($s->data ?? [])[$f['other_key'] ?? ''] ?? '')) . '</div>';
            } else {
                $buf[] = $this->fill($line, $values);
            }
        }
        $flush();

        return $out;
    }

    private function hasField(LetterTemplateVersion $v, string $key): bool
    {
        foreach ($v->schema['fields'] ?? [] as $f) {
            if (($f['key'] ?? '') === $key) {
                return true;
            }
        }

        return false;
    }

    // Isian yang tampil di dalam isian lain: pasangan gabungan (tanggal lahir) dan isian "lainnya".
    private function absorbedKeys(LetterTemplateVersion $v): array
    {
        $keys = [];
        foreach ($v->schema['fields'] ?? [] as $f) {
            if (! empty($f['combine_with']) && $this->hasField($v, $f['combine_with'])) {
                $keys[] = $f['combine_with'];
            }
            if (! empty($f['other_key']) && $this->hasField($v, $f['other_key'])) {
                $keys[] = $f['other_key'];
            }
        }

        return $keys;
    }

    private function birthCell(string $place, $date): string
    {
        $parts = ['', '', ''];
        $d = $this->stringify($date);
        if ($d !== '') {
            try {
                $c = \Carbon\Carbon::parse($d);
                $parts = [$c->format('d'), $c->format('m'), $c->format('Y')];
            } catch (\Throwable $e) {
            }
        }

        $bx = 'border:1px solid #000;padding:0 6px;font-size:10pt';
        $cells = '<td style="padding-right:8px">' . e($place) . '</td>';
        foreach ([['TGL', $parts[0], 24], ['BLN', $parts[1], 24], ['THN', $parts[2], 40]] as [$k, $val, $w]) {
            $cells .= '<td style="' . $bx . ';font-weight:bold">' . $k . '</td>'
                . '<td style="' . $bx . ';text-align:center;width:' . $w . 'px">' . e($val) . '</td>'
                . '<td style="width:6px"></td>';
        }

        return '<table style="border-collapse:collapse"><tr>' . $cells . '</tr></table>';
    }

    private function title(string $text): string
    {
        $lines = preg_split('/\R/u', $text, 2);
        $out = '<h2 class="title">' . e(trim($lines[0])) . '</h2>';

        if (isset($lines[1]) && trim($lines[1]) !== '') {
            $out .= '<div class="subtitle">' . $this->esc(trim($lines[1])) . '</div>';
        }

        return $out;
    }

    // Pilihan dicetak sebagai kotak centang; yang dipilih diberi tanda.
    // Pilihan dicetak sebagai kotak centang. Perilaku khusus hanya jika ditandai di isian (schema):
    // group_suffix = "X (Baru)" + "X (Perpanjang)" jadi satu baris; other_option + other_key = pilihan "lainnya" bertitik-titik.
    private function checklist(array $field, string $selected, string $other = ''): string
    {
        $options = array_map('strval', $field['options'] ?? []);
        $ck = fn (bool $on) => '<span style="font-family:DejaVu Sans,sans-serif;font-size:10pt">'
            . ($on ? '&#9745;' : '&#9744;') . '</span> ';

        $bases = [];
        if (! empty($field['group_suffix'])) {
            foreach ($options as $o) {
                if (preg_match('/^(.+?) \(([^()]+)\)$/u', $o, $m)) {
                    $bases[$m[1]] = ($bases[$m[1]] ?? 0) + 1;
                }
            }
        }

        $items = [];
        $groups = [];
        foreach ($options as $o) {
            if (preg_match('/^(.+?) \(([^()]+)\)$/u', $o, $m) && ($bases[$m[1]] ?? 0) >= 2) {
                if (! isset($groups[$m[1]])) {
                    $groups[$m[1]] = count($items);
                    $items[] = ['label' => $m[1], 'subs' => []];
                }
                $items[$groups[$m[1]]]['subs'][] = [$m[2], $o];
                continue;
            }
            $items[] = ['label' => $o, 'subs' => null];
        }

        $otherOption = $field['other_option'] ?? null;
        $cells = [];
        foreach ($items as $it) {
            if ($it['subs'] !== null) {
                $any = false;
                $subs = '';
                foreach ($it['subs'] as [$name, $full]) {
                    $on = $full === $selected;
                    $any = $any || $on;
                    $subs .= ' &nbsp;' . $ck($on) . e($name);
                }
                $cells[] = $ck($any) . e($it['label']) . $subs;
                continue;
            }

            $o = $it['label'];
            $label = e($o);
            if ($otherOption !== null && $o === $otherOption) {
                $stem = trim((string) preg_replace('/\s*lainnya$/iu', '', $o));
                $label = e($stem) . ' ' . ($o === $selected && trim($other) !== '' ? e($other) : str_repeat('&hellip;', 12));
            }
            $cells[] = $ck($o === $selected) . $label;
        }

        if (count($cells) <= 6) {
            return implode(' &nbsp; ', $cells);
        }

        // Dua kolom, diisi per kolom (kiri dulu, lalu kanan) seperti surat acuan.
        $half = (int) ceil(count($cells) / 2);
        $rows = '';
        for ($i = 0; $i < $half; $i++) {
            $rows .= '<tr><td style="width:50%;padding:1px 4px 1px 0">' . $cells[$i] . '</td>'
                . '<td style="width:50%;padding:1px 0">' . ($cells[$i + $half] ?? '') . '</td></tr>';
        }

        return '<table style="width:100%;border-collapse:collapse;font-size:11pt">' . $rows . '</table>';
    }

    private function kopResmi(Tenant $t, array $style, \Closure $pt): string
    {
        $line1 = 'RUKUN TETANGGA ' . ($t->rt_number ?: '-') . ' DAN RUKUN WARGA ' . ($t->rw_number ?: '-');
        $line2 = implode(' ', array_filter([
            $t->village ? 'KELURAHAN ' . $t->village : null,
            $t->district ? 'KECAMATAN ' . $t->district : null,
            $t->city,
        ]));
        $pos = $t->postal_code ? 'Kode Pos ' . $t->postal_code : '';

        return '<div class="kop" style="text-align:' . $style['align'] . ';border-bottom:' . \App\Support\KopStyle::LINE[$style['line']] . '">'
            . '<div style="font-size:' . $pt(15) . ';font-weight:bold">' . e(mb_strtoupper($line1)) . '</div>'
            . ($line2 !== '' ? '<div style="font-size:' . $pt(15) . ';font-weight:bold">' . e(mb_strtoupper($line2)) . '</div>' : '')
            . ($pos !== '' ? '<div style="font-size:' . $pt(12) . ';font-weight:bold">' . e($pos) . '</div>' : '')
            . '</div>';
    }

    private function fieldsTable(LetterSubmission $s, LetterTemplateVersion $v): string
    {
        $rows = '';
        foreach ($v->schema['fields'] ?? [] as $field) {
            if (($field['type'] ?? '') === 'file') {
                continue;
            }
            if (in_array($field['key'], $this->inlineKeys($v), true)) {
                continue;
            }

            $value = ($s->data ?? [])[$field['key']] ?? '';
            $isChoice = in_array($field['type'] ?? '', ['select', 'radio'], true) && ! empty($field['options']);

            // Isian opsional yang kosong tidak dicetak.
            if (! $isChoice && empty($field['required']) && $this->stringify($value) === '') {
                continue;
            }

            $key = $field['key'];
            $combine = $field['combine_with'] ?? null;

            // Isian yang sudah digabung ke isian lain (mis. tanggal lahir, keperluan lainnya) tidak dicetak sendiri.
            if (in_array($key, $this->absorbedKeys($v), true)) {
                continue;
            }

            $label = e($field['label']);
            if ($combine && $this->hasField($v, $combine) && ! empty($field['combined_label'])) {
                $label = e($field['combined_label']);
            } elseif (! empty($field['short_label'])) {
                $label = e($field['short_label']);
            }
            $lblStyle = ! empty($field['spaced']) ? ' style="letter-spacing:6px"' : '';

            if ($combine && $this->hasField($v, $combine)) {
                $cell = $this->birthCell($this->stringify($value), ($s->data ?? [])[$combine] ?? '');
            } elseif ($isChoice) {
                $cell = $this->checklist($field, $this->stringify($value), $this->stringify(($s->data ?? [])[$field['other_key'] ?? ''] ?? ''));
            } else {
                $cell = $this->esc($this->display($field, $value));
                if (! empty($field['bold'])) {
                    $cell = '<b>' . $cell . '</b>';
                }
            }

            $rows .= '<tr><td class="lbl"' . $lblStyle . '>- ' . $label . '</td><td class="colon">:</td><td>' . $cell . '</td></tr>';
        }

        return '<table class="fields">' . $rows . '</table>';
    }

    private function signature(Tenant $t, string $tanggal): string
    {
        $rwTitle = $t->rw_signer_title ?: 'Ketua RW ' . ($t->rw_number ?: '');
        $rtTitle = $t->signer_title ?: 'Ketua RT ' . ($t->rt_number ?: '');
        $place = ($t->city ? $t->city . ', ' : '') . $tanggal;
        $space = \App\Support\KopStyle::SIGN_SPACE[\App\Support\KopStyle::resolve($t->letterhead_style)['sign_space']];

        if (\App\Support\KopStyle::resolve($t->letterhead_style)['sign_style'] === 'formal') {
            $cell = fn ($top, $title, $name) => '<td><div>' . e($top) . '</div>'
                . '<div style="font-weight:bold">' . e(mb_strtoupper(trim($title))) . '</div>'
                . '<div style="height:' . $space . 'px"></div>'
                . '<div style="border-top:1px solid #000;margin:0 8%"></div>'
                . '<div>(' . e(mb_strtoupper((string) $name)) . ')</div></td>';

            return '<table class="sign2"><tr>'
                . $cell('Mengetahui,', $rwTitle, $t->rw_signer_name ?: '..........')
                . $cell($place, $rtTitle, $t->signer_name ?: '..........')
                . '</tr></table>';
        }

        return '<table class="sign2"><tr>'
            . '<td><div>Mengetahui,</div><div>' . e(trim($rwTitle)) . '</div><div style="height:' . $space . 'px"></div>'
            . '<div class="sign-name">' . e($t->rw_signer_name ?: '..........') . '</div></td>'
            . '<td><div>' . e($place) . '</div><div>' . e(trim($rtTitle)) . '</div><div style="height:' . $space . 'px"></div>'
            . '<div class="sign-name">' . e($t->signer_name ?: '..........') . '</div></td>'
            . '</tr></table>';
    }
}

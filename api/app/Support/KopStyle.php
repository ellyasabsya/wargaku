<?php

namespace App\Support;

// Tabel nilai ini harus sama dengan web/src/pages/surat/KopPreview.tsx.
class KopStyle
{
    public const DEFAULTS = [
        'model' => 'resmi',
        'align' => 'center',
        'scale' => 'normal',
        'line' => 'double',
        'show_org' => true,
        'sign_space' => 'normal',
        'sign_style' => 'formal',
    ];

    public const SCALE = ['small' => 0.9, 'normal' => 1, 'large' => 1.2];

    public const LINE = [
        'none' => 'none',
        'single' => '2px solid #000',
        'thick' => '4px solid #000',
        'double' => '4px double #000',
    ];

    public const SIGN_SPACE = ['small' => 45, 'normal' => 70, 'large' => 100];

    public static function resolve(mixed $raw): array
    {
        $raw = is_array($raw) ? $raw : [];
        $out = self::DEFAULTS;

        $enums = [
            'model' => ['resmi', 'ringkas'],
            'align' => ['center', 'left'],
            'sign_style' => ['formal', 'klasik'],
        ];
        foreach ($enums as $key => $allowed) {
            if (in_array($raw[$key] ?? null, $allowed, true)) {
                $out[$key] = $raw[$key];
            }
        }
        foreach (['scale' => self::SCALE, 'line' => self::LINE, 'sign_space' => self::SIGN_SPACE] as $key => $allowed) {
            $v = $raw[$key] ?? null;
            if (is_string($v) && array_key_exists($v, $allowed)) {
                $out[$key] = $v;
            }
        }
        if (array_key_exists('show_org', $raw)) {
            $out['show_org'] = filter_var($raw['show_org'], FILTER_VALIDATE_BOOLEAN);
        }

        return $out;
    }
}

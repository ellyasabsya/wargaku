<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

final class CashPeriod
{
    /** @return array{0:int,1:int} [tahun, bulan] dari teks YYYY-MM */
    public static function parse(string $period): array
    {
        if (! preg_match('/^(\d{4})-(0[1-9]|1[0-2])$/', $period, $m)) {
            throw ValidationException::withMessages(['period' => ['Format periode harus YYYY-MM.']]);
        }

        return [(int) $m[1], (int) $m[2]];
    }

    /** @return array{0:int,1:int} */
    public static function current(): array
    {
        $now = now();

        return [$now->year, $now->month];
    }

    // Angka urut bulan, untuk membandingkan periode
    public static function key(int $year, int $month): int
    {
        return $year * 12 + $month;
    }

    /** @return array{0:int,1:int} */
    public static function fromKey(int $key): array
    {
        $year = intdiv($key - 1, 12);

        return [$year, $key - $year * 12];
    }

    public static function label(int $year, int $month): string
    {
        return sprintf('%04d-%02d', $year, $month);
    }
}

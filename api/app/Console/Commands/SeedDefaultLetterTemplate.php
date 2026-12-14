<?php

namespace App\Console\Commands;

use App\Services\DefaultLetterTemplate;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SeedDefaultLetterTemplate extends Command
{
    protected $signature = 'letters:seed-default {tenant? : ID RT, kosongkan untuk semua RT}';

    protected $description = 'Tambahkan atau perbarui template Surat Keterangan standar (hanya yang belum diubah RT).';

    public function handle(DefaultLetterTemplate $seeder): int
    {
        $ids = $this->argument('tenant')
            ? [(int) $this->argument('tenant')]
            : DB::table('tenants')->pluck('id')->all();

        foreach ($ids as $id) {
            $made = $seeder->ensureFor((int) $id);
            if ($made) {
                $this->line("RT {$id}: template dibuat (#{$made})");
                continue;
            }

            $ver = $seeder->refreshFor((int) $id);
            $this->line("RT {$id}: " . ($ver ? "diperbarui ke versi baru (#{$ver})" : 'sudah terbaru atau sudah diubah RT, dilewati'));
        }

        return self::SUCCESS;
    }
}

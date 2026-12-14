<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Nilai kosong dijadikan NULL supaya tidak dianggap kembar.
        DB::table('households')->where('kk_number', '')->update(['kk_number' => null]);
        DB::table('residents')->where('nik', '')->update(['nik' => null]);

        $kkDup = DB::table('households')->whereNotNull('kk_number')
            ->select('tenant_id', 'kk_number')->groupBy('tenant_id', 'kk_number')->havingRaw('COUNT(*) > 1')->exists();
        $nikDup = DB::table('residents')->whereNotNull('nik')
            ->select('tenant_id', 'nik')->groupBy('tenant_id', 'nik')->havingRaw('COUNT(*) > 1')->exists();

        if (! $kkDup) {
            Schema::table('households', fn (Blueprint $t) => $t->unique(['tenant_id', 'kk_number'], 'households_tenant_kk_unique'));
        } else {
            fwrite(STDERR, "PERINGATAN: ada Nomor KK kembar, aturan unik KK dilewati. Rapikan datanya lalu jalankan ulang.\n");
        }

        if (! $nikDup) {
            Schema::table('residents', fn (Blueprint $t) => $t->unique(['tenant_id', 'nik'], 'residents_tenant_nik_unique'));
        } else {
            fwrite(STDERR, "PERINGATAN: ada NIK kembar, aturan unik NIK dilewati. Rapikan datanya lalu jalankan ulang.\n");
        }
    }

    public function down(): void
    {
        Schema::table('residents', function (Blueprint $t) {
            try { $t->dropUnique('residents_tenant_nik_unique'); } catch (\Throwable $e) {}
        });
        Schema::table('households', function (Blueprint $t) {
            try { $t->dropUnique('households_tenant_kk_unique'); } catch (\Throwable $e) {}
        });
    }
};

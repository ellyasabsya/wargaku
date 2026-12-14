<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Memastikan aturan unik Nomor KK dan NIK per RT benar-benar ada di database.
// Aman dijalankan berulang: yang sudah ada dilewati. Bila masih ada data kembar, aturan itu dilewati dengan peringatan.
return new class extends Migration
{
    public function up(): void
    {
        DB::table('households')->where('kk_number', '')->update(['kk_number' => null]);
        DB::table('residents')->where('nik', '')->update(['nik' => null]);

        $ada = fn (string $tabel, string $nama) => collect(Schema::getIndexes($tabel))->contains(fn ($i) => ($i['name'] ?? '') === $nama);

        if (! $ada('households', 'households_tenant_kk_unique')) {
            $kembar = DB::table('households')->whereNotNull('kk_number')
                ->select('tenant_id', 'kk_number')->groupBy('tenant_id', 'kk_number')->havingRaw('COUNT(*) > 1')->exists();
            if ($kembar) {
                fwrite(STDERR, "PERINGATAN: ada Nomor KK kembar, aturan unik KK dilewati. Rapikan datanya lalu jalankan ulang.\n");
            } else {
                Schema::table('households', fn (Blueprint $t) => $t->unique(['tenant_id', 'kk_number'], 'households_tenant_kk_unique'));
                fwrite(STDOUT, "Aturan unik Nomor KK dipasang.\n");
            }
        }

        if (! $ada('residents', 'residents_tenant_nik_unique')) {
            $kembar = DB::table('residents')->whereNotNull('nik')
                ->select('tenant_id', 'nik')->groupBy('tenant_id', 'nik')->havingRaw('COUNT(*) > 1')->exists();
            if ($kembar) {
                fwrite(STDERR, "PERINGATAN: ada NIK kembar, aturan unik NIK dilewati. Rapikan datanya lalu jalankan ulang.\n");
            } else {
                Schema::table('residents', fn (Blueprint $t) => $t->unique(['tenant_id', 'nik'], 'residents_tenant_nik_unique'));
                fwrite(STDOUT, "Aturan unik NIK dipasang.\n");
            }
        }
    }

    public function down(): void
    {
    }
};

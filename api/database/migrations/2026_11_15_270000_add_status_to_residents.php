<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->string('housing_status', 20)->nullable();      // Milik Sendiri / Kontrak / Kos
            $table->string('ktp_status', 30)->nullable();          // Sesuai Domisili / Tidak Sesuai Domisili / KTP Luar Daerah
            $table->string('resident_status', 20)->default('Aktif'); // Aktif / Pindah / Meninggal Dunia
            $table->date('move_date')->nullable();                 // tanggal pindah atau meninggal
            $table->string('move_destination')->nullable();        // tujuan pindah
        });
    }

    public function down(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->dropColumn(['housing_status', 'ktp_status', 'resident_status', 'move_date', 'move_destination']);
        });
    }
};

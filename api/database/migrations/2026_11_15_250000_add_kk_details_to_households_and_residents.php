<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('households', function (Blueprint $table) {
            $table->string('rt', 5)->nullable();
            $table->string('rw', 5)->nullable();
            $table->string('village', 100)->nullable();   // Desa/Kelurahan
            $table->string('district', 100)->nullable();  // Kecamatan
            $table->string('city', 100)->nullable();      // Kabupaten/Kota
            $table->string('province', 100)->nullable();
            $table->string('postal_code', 5)->nullable();
        });

        Schema::table('residents', function (Blueprint $table) {
            $table->string('gender', 15)->nullable();
            $table->string('birth_place', 100)->nullable();
            $table->date('birth_date')->nullable();
            $table->string('religion', 50)->nullable();
            $table->string('education', 100)->nullable();
            $table->string('occupation', 100)->nullable();
            $table->string('blood_type', 3)->nullable();
            $table->string('marital_status', 30)->nullable();
            $table->date('marriage_date')->nullable();
            $table->string('citizenship', 3)->nullable()->default('WNI');
            $table->string('passport_number', 30)->nullable();
            $table->string('kitas_number', 30)->nullable();
            $table->string('father_name')->nullable();
            $table->string('mother_name')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('residents', function (Blueprint $table) {
            $table->dropColumn([
                'gender', 'birth_place', 'birth_date', 'religion', 'education', 'occupation',
                'blood_type', 'marital_status', 'marriage_date', 'citizenship',
                'passport_number', 'kitas_number', 'father_name', 'mother_name',
            ]);
        });

        Schema::table('households', function (Blueprint $table) {
            $table->dropColumn(['rt', 'rw', 'village', 'district', 'city', 'province', 'postal_code']);
        });
    }
};

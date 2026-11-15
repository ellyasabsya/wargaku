<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private array $columns = [
        'rt_number', 'rw_number', 'address', 'village', 'district',
        'city', 'province', 'postal_code', 'signer_name', 'signer_title',
    ];

    public function up(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            foreach ($this->columns as $column) {
                $table->string($column)->nullable();
            }
        });

        // Isi tenant yang sudah ada dari data pendaftaran.
        $copy = ['rt_number', 'rw_number', 'address', 'village', 'district', 'city', 'province', 'postal_code'];

        DB::table('registrations')
            ->whereNotNull('tenant_id')
            ->orderBy('id')
            ->get()
            ->each(function ($registration) use ($copy) {
                $values = [];
                foreach ($copy as $column) {
                    $values[$column] = $registration->{$column} ?? null;
                }
                DB::table('tenants')->where('id', $registration->tenant_id)->update($values);
            });
    }

    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $table) {
            $table->dropColumn($this->columns);
        });
    }
};

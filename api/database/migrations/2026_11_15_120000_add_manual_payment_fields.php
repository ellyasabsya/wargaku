<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('registrations', function (Blueprint $table) {
            $table->string('public_token', 64)->nullable()->unique()->after('id');
        });

        foreach (DB::table('registrations')->whereNull('public_token')->pluck('id') as $id) {
            DB::table('registrations')->where('id', $id)->update(['public_token' => Str::random(40)]);
        }

        Schema::table('payments', function (Blueprint $table) {
            $table->string('proof_path')->nullable();
            $table->text('admin_note')->nullable();
            $table->unsignedBigInteger('confirmed_by')->nullable();
            $table->timestamp('confirmed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn(['proof_path', 'admin_note', 'confirmed_by', 'confirmed_at']);
        });
        Schema::table('registrations', function (Blueprint $table) {
            $table->dropColumn('public_token');
        });
    }
};

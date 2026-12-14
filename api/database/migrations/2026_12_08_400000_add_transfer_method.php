<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::table('cash_entries', fn (Blueprint $t) => $t->string('method', 10)->default('tunai'));
        Schema::create('dues_banks', function (Blueprint $t) {
            $t->unsignedBigInteger('tenant_id')->unique();
            $t->string('bank_name', 60); $t->string('account_no', 40); $t->string('holder', 80);
        });
    }
};

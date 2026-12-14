<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::create('transfer_links', function (Blueprint $t) {
            $t->unsignedBigInteger('tenant_id')->unique(); $t->string('token', 64)->unique();
        });
        Schema::create('transfer_claims', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('tenant_id')->index(); $t->unsignedBigInteger('household_id');
            $t->string('period', 7); $t->date('date'); $t->text('items'); $t->unsignedBigInteger('total');
            $t->string('proof'); $t->string('status', 10)->default('menunggu'); $t->timestamps();
        });
    }
};

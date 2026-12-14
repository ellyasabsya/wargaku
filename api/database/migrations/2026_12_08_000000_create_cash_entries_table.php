<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::create('cash_entries', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('tenant_id')->index();
            $t->string('type', 3);
            $t->unsignedBigInteger('amount');
            $t->string('note');
            $t->date('date');
            $t->unsignedBigInteger('household_id')->nullable();
            $t->string('period', 7)->nullable();
            $t->string('collector')->nullable();
            $t->unsignedBigInteger('created_by');
            $t->timestamp('voided_at')->nullable();
            $t->string('void_reason')->nullable();
            $t->timestamps();
        });
    }
    public function down(): void { Schema::dropIfExists('cash_entries'); }
};

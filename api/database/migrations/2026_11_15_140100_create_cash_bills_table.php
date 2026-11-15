<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cash_bills', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('cash_fund_id')->constrained('cash_funds')->restrictOnDelete();
            $table->foreignId('household_id')->constrained('households')->restrictOnDelete();
            $table->unsignedSmallInteger('period_year');
            $table->unsignedTinyInteger('period_month');
            $table->unsignedBigInteger('amount'); // salinan nominal saat tagihan terbit
            $table->string('status')->default('unpaid'); // unpaid, paid, void
            $table->timestamps();

            $table->unique(['cash_fund_id', 'household_id', 'period_year', 'period_month'], 'cash_bills_unique_period');
            $table->index(['tenant_id', 'period_year', 'period_month', 'status'], 'cash_bills_period_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cash_bills');
    }
};

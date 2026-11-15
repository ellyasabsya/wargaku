<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cash_visits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('household_id')->constrained('households')->restrictOnDelete();
            $table->unsignedSmallInteger('period_year');
            $table->unsignedTinyInteger('period_month');
            $table->foreignId('visited_by')->constrained('users')->restrictOnDelete();
            $table->string('outcome')->default('not_met');
            $table->string('note')->nullable();
            $table->char('client_uuid', 36);
            $table->timestamp('visited_at');
            $table->timestamps();

            $table->unique(['tenant_id', 'client_uuid']);
            $table->index(['tenant_id', 'period_year', 'period_month', 'household_id'], 'cash_visits_period');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cash_visits');
    }
};

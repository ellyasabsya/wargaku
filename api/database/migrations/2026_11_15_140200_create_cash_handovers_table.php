<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cash_handovers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('collector_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('verified_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->unsignedBigInteger('expected_amount');
            $table->unsignedBigInteger('handed_amount');
            $table->bigInteger('difference'); // diserahkan dikurangi seharusnya
            $table->string('status')->default('submitted'); // submitted, verified, rejected
            $table->string('note')->nullable();
            $table->string('review_note')->nullable();
            $table->char('client_uuid', 36);
            $table->timestamp('handed_at');
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'client_uuid']);
            $table->index(['tenant_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cash_handovers');
    }
};

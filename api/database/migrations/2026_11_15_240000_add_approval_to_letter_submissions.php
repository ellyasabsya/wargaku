<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('letter_counters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('year');
            $table->unsignedInteger('last_number')->default(0);
            $table->timestamps();
            $table->unique(['tenant_id', 'year']);
        });

        Schema::table('letter_submissions', function (Blueprint $table) {
            $table->string('letter_number')->nullable();
            $table->string('verification_code', 32)->nullable()->unique();
            $table->timestamp('approved_at')->nullable();
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->string('pdf_path')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('letter_submissions', function (Blueprint $table) {
            $table->dropUnique(['verification_code']);
            $table->dropColumn(['letter_number', 'verification_code', 'approved_at', 'approved_by', 'pdf_path']);
        });
        Schema::dropIfExists('letter_counters');
    }
};

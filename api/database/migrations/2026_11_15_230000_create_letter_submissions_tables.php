<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('letter_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('letter_template_id')->constrained()->cascadeOnDelete();
            $table->foreignId('letter_template_version_id')->constrained()->cascadeOnDelete();
            $table->string('submission_number');
            $table->string('public_token', 64)->unique();
            $table->string('status')->default('diajukan'); // diajukan, diproses, perlu_perbaikan, disetujui, ditolak
            $table->json('data');
            $table->string('nik', 16)->nullable()->index();
            $table->string('applicant_name')->nullable();
            $table->text('review_note')->nullable();
            $table->unsignedBigInteger('resident_id')->nullable();
            $table->string('submitted_ip', 45)->nullable();
            $table->timestamps();
            $table->unique(['tenant_id', 'submission_number']);
        });

        Schema::create('letter_submission_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('letter_submission_id')->constrained()->cascadeOnDelete();
            $table->string('field_key');
            $table->string('original_name');
            $table->string('path');
            $table->string('mime')->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('letter_submission_files');
        Schema::dropIfExists('letter_submissions');
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cash_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('cash_bill_id')->constrained('cash_bills')->restrictOnDelete();
            $table->unsignedBigInteger('amount');
            $table->timestamp('paid_at');
            $table->foreignId('received_by')->constrained('users')->restrictOnDelete();
            $table->char('client_uuid', 36);
            $table->foreignId('cash_handover_id')->nullable()->constrained('cash_handovers')->restrictOnDelete();
            // 1 = sah, NULL = dibatalkan. Unik per tagihan: hanya satu pembayaran sah,
            // tetapi tagihan boleh dibayar ulang setelah pembayaran lama dibatalkan.
            $table->unsignedTinyInteger('active')->nullable()->default(1);
            $table->timestamp('voided_at')->nullable();
            $table->foreignId('voided_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('void_reason')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'client_uuid']);
            $table->unique(['cash_bill_id', 'active'], 'cash_payments_one_active');
            $table->index(['tenant_id', 'received_by', 'paid_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cash_payments');
    }
};

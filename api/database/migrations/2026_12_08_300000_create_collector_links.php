<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::create('collector_links', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('tenant_id')->index(); $t->string('name', 80);
            $t->string('token', 64)->unique(); $t->unsignedBigInteger('created_by');
            $t->timestamp('revoked_at')->nullable(); $t->timestamps();
        });
        Schema::table('cash_entries', fn (Blueprint $t) => $t->unsignedBigInteger('collector_link_id')->nullable());
    }
};

<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::create('due_types', function (Blueprint $t) {
            $t->id(); $t->unsignedBigInteger('tenant_id')->index();
            $t->string('name', 60); $t->unsignedBigInteger('amount');
            $t->boolean('is_active')->default(true); $t->timestamps();
        });
        Schema::create('due_exemptions', function (Blueprint $t) {
            $t->unsignedBigInteger('tenant_id'); $t->unsignedBigInteger('household_id'); $t->unsignedBigInteger('due_type_id');
            $t->unique(['household_id', 'due_type_id']);
        });
        Schema::table('cash_entries', fn (Blueprint $t) => $t->unsignedBigInteger('due_type_id')->nullable());
    }
};

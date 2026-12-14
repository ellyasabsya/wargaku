<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
    public function up(): void {
        Schema::table('households', function (Blueprint $t) {
            $t->string('house_no', 20)->nullable();
            $t->string('collect_note', 150)->nullable();
        });
    }
};

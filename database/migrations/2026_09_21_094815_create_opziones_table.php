<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('opzioni', function (Blueprint $table) {
            $table->id();
            $table->string('categoria');
            $table->string('valore');
            $table->unsignedInteger('ordine')->default(0);
            $table->timestamps();
            $table->unique(['categoria', 'valore']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('opzioni');
    }
};

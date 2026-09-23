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
        Schema::create('scadenze', function (Blueprint $table) {
            $table->id();
            $table->foreignId('immobile_id')->constrained('immobili')->cascadeOnDelete();
            $table->string('tipo_scadenza');
            $table->date('data');
            $table->string('priorita')->nullable();
            $table->boolean('completata')->default(false);
            $table->string('responsabile')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('scadenze');
    }
};

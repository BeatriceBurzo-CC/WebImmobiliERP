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
        Schema::create('attivita', function (Blueprint $table) {
            $table->id();
            $table->foreignId('immobile_id')->nullable()->constrained('immobili')->nullOnDelete();
            $table->date('data');
            $table->string('tipo_attivita');
            $table->string('cliente_contatto')->nullable();
            $table->string('telefono')->nullable();
            $table->string('esito')->nullable();
            $table->date('prossimo_richiamo')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('attivita');
    }
};

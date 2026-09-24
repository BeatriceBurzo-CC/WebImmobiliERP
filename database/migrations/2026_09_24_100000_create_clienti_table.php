<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clienti', function (Blueprint $table) {
            $table->id();
            $table->string('tipo_cliente')->default('Persona');
            $table->string('nome')->nullable();
            $table->string('cognome')->nullable();
            $table->string('ragione_sociale')->nullable();
            $table->string('codice_fiscale')->nullable();
            $table->string('partita_iva')->nullable();
            $table->string('email')->nullable();
            $table->string('telefono')->nullable();
            $table->string('telefono_secondario')->nullable();
            $table->string('indirizzo')->nullable();
            $table->string('citta')->nullable();
            $table->string('cap')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
        });

        Schema::table('immobili', function (Blueprint $table) {
            $table->foreignId('cliente_id')->nullable()->after('proprietario')->constrained('clienti')->nullOnDelete();
        });

        Schema::table('attivita', function (Blueprint $table) {
            $table->foreignId('cliente_id')->nullable()->after('immobile_id')->constrained('clienti')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('attivita', function (Blueprint $table) {
            $table->dropForeign(['cliente_id']);
            $table->dropColumn('cliente_id');
        });

        Schema::table('immobili', function (Blueprint $table) {
            $table->dropForeign(['cliente_id']);
            $table->dropColumn('cliente_id');
        });

        Schema::dropIfExists('clienti');
    }
};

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
        Schema::create('immobili', function (Blueprint $table) {
            $table->id();
            $table->string('codice')->unique();
            $table->string('stato')->nullable();
            $table->string('contratto')->nullable();
            $table->string('tipologia')->nullable();
            $table->string('titolo');
            $table->string('indirizzo')->nullable();
            $table->string('zona_comune')->nullable();
            $table->string('proprietario')->nullable();
            $table->string('telefono')->nullable();
            $table->string('email')->nullable();
            $table->decimal('prezzo_richiesto', 12, 2)->nullable();
            $table->decimal('prezzo_pubblicato', 12, 2)->nullable();
            $table->decimal('superficie_mq', 8, 2)->nullable();
            $table->unsignedInteger('locali')->nullable();
            $table->unsignedInteger('camere')->nullable();
            $table->unsignedInteger('bagni')->nullable();
            $table->string('box_posto_auto')->nullable();
            $table->string('piano')->nullable();
            $table->string('ascensore')->nullable();
            $table->string('classe_energetica')->nullable();
            $table->date('data_acquisizione')->nullable();
            $table->date('scadenza_incarico')->nullable();
            $table->string('stato_documenti')->nullable();
            $table->string('ape')->nullable();
            $table->string('planimetria')->nullable();
            $table->string('atto_provenienza')->nullable();
            $table->string('incarico_firmato')->nullable();
            $table->string('visura_catastale')->nullable();
            $table->string('conformita_urbanistica')->nullable();
            $table->string('pubblicato_portali')->nullable();
            $table->string('link_annuncio')->nullable();
            $table->string('referente_nota')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('immobili');
    }
};

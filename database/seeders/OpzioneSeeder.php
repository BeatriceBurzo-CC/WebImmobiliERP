<?php

namespace Database\Seeders;

use App\Models\Opzione;
use Illuminate\Database\Seeder;

class OpzioneSeeder extends Seeder
{
    /**
     * Liste a discesa riprese dal foglio CONFIG dell'Excel originale.
     */
    public function run(): void
    {
        $liste = [
            'STATO' => ['In acquisizione', 'In vendita', 'In trattativa', 'Sospeso', 'Venduto', 'Ritirato'],
            'TIPOLOGIA' => ['Appartamento', 'Villa', 'Casa indipendente', 'Locale commerciale', 'Ufficio', 'Box', 'Terreno', 'Altro'],
            'CONTRATTO' => ['Vendita', 'Locazione', 'Vendita/Locazione'],
            'DOCUMENTI' => ['Completi', 'Da verificare', 'Mancanti'],
            'PRIORITA' => ['Alta', 'Media', 'Bassa'],
            'TIPO_SCADENZA' => ['Scadenza incarico', 'APE', 'Proposta', 'Compromesso', 'Rogito'],
            'TIPO_ATTIVITA' => ['Telefonata', 'Email', 'WhatsApp', 'Visita', 'Acquisizione', 'Valutazione', 'Nota interna'],
            'ESITO' => ['Da fare', 'Fatto', 'Annullato'],
        ];

        foreach ($liste as $categoria => $valori) {
            foreach ($valori as $indice => $valore) {
                Opzione::updateOrCreate(
                    ['categoria' => $categoria, 'valore' => $valore],
                    ['ordine' => $indice]
                );
            }
        }
    }
}

<?php

namespace Tests\Feature\Models;

use App\Models\Immobile;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class ImmobileTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_next_codice_increments_the_latest_code_for_the_current_year(): void
    {
        $this->travelTo('2026-09-24');

        Immobile::query()->create([
            'codice' => 'WEB-2026-1000',
            'titolo' => 'Casa di prova',
        ]);

        $this->assertSame('WEB-2026-1001', Immobile::nextCodice());

        $this->travelBack();
    }

    public function test_document_statuses_are_derived_from_uploaded_document_categories(): void
    {
        $immobile = Immobile::query()->create([
            'codice' => 'WEB-2026-001',
            'titolo' => 'Casa di prova',
        ]);

        $immobile->documenti()->create([
            'categoria' => 'APE',
            'percorso_file' => 'documenti-immobili/ape.pdf',
        ]);

        $immobile->syncDocumentStatuses();

        $this->assertDatabaseHas('immobili', [
            'id' => $immobile->id,
            'ape' => 'Completi',
            'planimetria' => 'Mancanti',
            'stato_documenti' => 'Mancanti',
        ]);
    }
}

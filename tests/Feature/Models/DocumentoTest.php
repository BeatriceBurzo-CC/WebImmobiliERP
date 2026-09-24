<?php

namespace Tests\Feature\Models;

use App\Models\Documento;
use Tests\TestCase;

class DocumentoTest extends TestCase
{
    public function test_categoria_da_nome_file_uses_the_suffix_after_the_last_underscore(): void
    {
        $this->assertSame('APE', Documento::categoriaDaNomeFile('immobileviarossini_APE.pdf'));
        $this->assertSame('DOCUMENTI PROPRIETA', Documento::categoriaDaNomeFile('immobile_rossini_ATTO_PROVENIENZA.pdf'));
        $this->assertSame('CONFORMITA URBANISTICA', Documento::categoriaDaNomeFile('immobile_CONFORMITA_URBANISTICA.png'));
    }

    public function test_categoria_da_nome_file_rejects_names_without_a_valid_suffix(): void
    {
        $this->assertNull(Documento::categoriaDaNomeFile('immobileviarossini.pdf'));
        $this->assertNull(Documento::categoriaDaNomeFile('immobile_DOCUMENTO.pdf'));
    }
}

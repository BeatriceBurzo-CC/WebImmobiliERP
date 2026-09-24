<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Documento extends Model
{
    use HasFactory;

    public const CATEGORIE_PER_SUFFIX = [
        'APE' => 'APE',
        'PLANIMETRIA' => 'PLANIMETRIE',
        'ATTO_PROVENIENZA' => 'DOCUMENTI PROPRIETA',
        'INCARICO_FIRMATO' => 'INCARICO',
        'VISURA_CATASTALE' => 'VISURE E CATASTO',
        'CONFORMITA_URBANISTICA' => 'CONFORMITA URBANISTICA',
    ];

    protected $table = 'documenti';

    protected $guarded = ['id'];

    public function immobile(): BelongsTo
    {
        return $this->belongsTo(Immobile::class);
    }

    public function caricatoDa(): BelongsTo
    {
        return $this->belongsTo(User::class, 'caricato_da_id');
    }

    public static function categoriaDaNomeFile(string $nomeFile): ?string
    {
        $nomeSenzaEstensione = pathinfo($nomeFile, PATHINFO_FILENAME);

        if (! str_contains($nomeSenzaEstensione, '_')) {
            return null;
        }

        $nomeMaiuscolo = str($nomeSenzaEstensione)->upper()->toString();

        foreach (self::CATEGORIE_PER_SUFFIX as $suffix => $category) {
            if (str_ends_with($nomeMaiuscolo, "_{$suffix}")) {
                return $category;
            }
        }

        return null;
    }
}

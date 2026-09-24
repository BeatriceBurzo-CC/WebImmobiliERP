<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Immobile extends Model
{
    use HasFactory;

    public const DOCUMENT_STATUS_FIELDS = [
        'ape' => 'APE',
        'planimetria' => 'PLANIMETRIE',
        'atto_provenienza' => 'DOCUMENTI PROPRIETA',
        'incarico_firmato' => 'INCARICO',
        'visura_catastale' => 'VISURE E CATASTO',
        'conformita_urbanistica' => 'CONFORMITA URBANISTICA',
    ];

    protected $table = 'immobili';

    protected $guarded = ['id'];

    protected $casts = [
        'prezzo_richiesto' => 'decimal:2',
        'prezzo_pubblicato' => 'decimal:2',
        'superficie_mq' => 'decimal:2',
        'data_acquisizione' => 'date',
        'scadenza_incarico' => 'date',
    ];

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class);
    }

    public function scadenze(): HasMany
    {
        return $this->hasMany(Scadenza::class);
    }

    public function attivita(): HasMany
    {
        return $this->hasMany(Attivita::class);
    }

    public function documenti(): HasMany
    {
        return $this->hasMany(Documento::class);
    }

    public static function nextCodice(): string
    {
        $year = now()->year;
        $lastSequence = static::query()
            ->where('codice', 'like', "WEB-{$year}-%")
            ->pluck('codice')
            ->map(fn (string $code): int => (int) str($code)->afterLast('-')->toString())
            ->max() ?? 0;

        return sprintf('WEB-%d-%03d', $year, $lastSequence + 1);
    }

    public function syncDocumentStatuses(): void
    {
        $uploadedCategories = $this->documenti()->pluck('categoria')->flip();
        $statuses = [];

        foreach (self::DOCUMENT_STATUS_FIELDS as $field => $category) {
            $statuses[$field] = $uploadedCategories->has($category) ? 'Completi' : 'Mancanti';
        }

        $statuses['stato_documenti'] = in_array('Mancanti', $statuses, true) ? 'Mancanti' : 'Completi';

        $this->update($statuses);
    }
}

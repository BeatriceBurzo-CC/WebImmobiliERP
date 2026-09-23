<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Immobile extends Model
{
    use HasFactory;

    protected $table = 'immobili';

    protected $guarded = ['id'];

    protected $casts = [
        'prezzo_richiesto' => 'decimal:2',
        'prezzo_pubblicato' => 'decimal:2',
        'superficie_mq' => 'decimal:2',
        'data_acquisizione' => 'date',
        'scadenza_incarico' => 'date',
    ];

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
}

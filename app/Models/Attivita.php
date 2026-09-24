<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Attivita extends Model
{
    use HasFactory;

    protected $table = 'attivita';

    protected $guarded = ['id'];

    protected $casts = [
        'data' => 'date',
        'prossimo_richiamo' => 'date',
    ];

    public function immobile(): BelongsTo
    {
        return $this->belongsTo(Immobile::class);
    }

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class);
    }
}

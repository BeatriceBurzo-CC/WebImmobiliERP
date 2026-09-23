<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Scadenza extends Model
{
    use HasFactory;

    protected $table = 'scadenze';

    protected $guarded = ['id'];

    protected $casts = [
        'data' => 'date',
        'completata' => 'boolean',
    ];

    public function immobile(): BelongsTo
    {
        return $this->belongsTo(Immobile::class);
    }
}


<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Opzione extends Model
{
    use HasFactory;

    protected $table = 'opzioni';

    protected $guarded = ['id'];

    /**
     * Restituisce i valori (ordinati) di una categoria, es. Opzione::valoriPer('STATO').
     */
    public static function valoriPer(string $categoria): array
    {
        return static::query()
            ->where('categoria', $categoria)
            ->orderBy('ordine')
            ->pluck('valore', 'valore')
            ->all();
    }
}

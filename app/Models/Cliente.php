<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Cliente extends Model
{
    use HasFactory;

    protected $table = 'clienti';

    protected $guarded = ['id'];

    public function immobili(): HasMany
    {
        return $this->hasMany(Immobile::class);
    }

    public function attivita(): HasMany
    {
        return $this->hasMany(Attivita::class);
    }

    /**
     * Synchronize the properties linked to this customer.
     *
     * @param  array<int, int|string>  $immobileIds
     */
    public function syncImmobili(array $immobileIds): void
    {
        $this->immobili()->update(['cliente_id' => null]);

        if ($immobileIds === []) {
            return;
        }

        Immobile::query()
            ->whereIn('id', $immobileIds)
            ->update(['cliente_id' => $this->getKey()]);
    }

    public function getNominativoAttribute(): string
    {
        if ($this->tipo_cliente === 'Azienda') {
            return $this->ragione_sociale ?: 'Azienda senza nome';
        }

        return trim($this->nome.' '.$this->cognome) ?: 'Cliente senza nome';
    }
}

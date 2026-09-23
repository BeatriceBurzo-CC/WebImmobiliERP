<?php

namespace App\Filament\Widgets;

use App\Models\Attivita;
use App\Models\Immobile;
use Filament\Widgets\StatsOverviewWidget as BaseWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

class PortafoglioOverview extends BaseWidget
{
    protected function getStats(): array
    {
        $attivi = Immobile::whereNotIn('stato', ['Venduto', 'Ritirato']);

        return [
            Stat::make('Portafoglio attivo', (clone $attivi)->count())
                ->description('In vendita, in trattativa o in acquisizione')
                ->color('primary'),

            Stat::make('In vendita', Immobile::where('stato', 'In vendita')->count())
                ->color('success'),

            Stat::make('In trattativa', Immobile::where('stato', 'In trattativa')->count())
                ->color('warning'),

            Stat::make('Venduti', Immobile::where('stato', 'Venduto')->count())
                ->color('gray'),

            Stat::make('Valore richiesto attivo', '€ '.number_format((clone $attivi)->sum('prezzo_richiesto'), 0, ',', '.'))
                ->color('primary'),

            Stat::make('Documenti mancanti', Immobile::where('stato_documenti', 'Mancanti')->count())
                ->color('danger'),

            Stat::make('Incarichi scaduti', Immobile::whereNotIn('stato', ['Venduto'])
                ->whereNotNull('scadenza_incarico')
                ->where('scadenza_incarico', '<', now())
                ->count())
                ->color('danger'),

            Stat::make('Incarichi entro 30 giorni', Immobile::whereNotIn('stato', ['Venduto'])
                ->whereBetween('scadenza_incarico', [now(), now()->addDays(30)])
                ->count())
                ->color('warning'),

            Stat::make('Richiami clienti scaduti', Attivita::whereNotNull('prossimo_richiamo')
                ->where('prossimo_richiamo', '<', now())
                ->where(fn ($q) => $q->whereNull('esito')->orWhere('esito', '!=', 'Fatto'))
                ->count())
                ->color('danger'),
        ];
    }
}

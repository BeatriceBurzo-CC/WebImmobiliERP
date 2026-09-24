<?php

namespace App\Filament\Resources\ClienteResource\RelationManagers;

use App\Filament\Resources\ImmobileResource;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables;
use Filament\Tables\Table;

class ImmobiliRelationManager extends RelationManager
{
    protected static string $relationship = 'immobili';

    protected static ?string $title = 'Immobili collegati';

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('titolo')
            ->columns([
                Tables\Columns\TextColumn::make('codice')
                    ->label('Codice')
                    ->searchable(),
                Tables\Columns\TextColumn::make('titolo')
                    ->label('Immobile')
                    ->searchable(),
                Tables\Columns\TextColumn::make('stato')
                    ->badge(),
                Tables\Columns\TextColumn::make('zona_comune')
                    ->label('Zona / Comune'),
                Tables\Columns\TextColumn::make('prezzo_richiesto')
                    ->money('EUR'),
            ])
            ->actions([
                Tables\Actions\Action::make('modifica')
                    ->icon('heroicon-o-pencil-square')
                    ->url(fn ($record): string => ImmobileResource::getUrl('edit', ['record' => $record])),
            ]);
    }
}

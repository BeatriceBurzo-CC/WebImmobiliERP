<?php

namespace App\Filament\Resources\ClienteResource\RelationManagers;

use App\Filament\Resources\AttivitaResource;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables;
use Filament\Tables\Table;

class AttivitaRelationManager extends RelationManager
{
    protected static string $relationship = 'attivita';

    protected static ?string $title = 'Attività collegate';

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('tipo_attivita')
            ->columns([
                Tables\Columns\TextColumn::make('data')
                    ->date('d/m/Y')
                    ->sortable(),
                Tables\Columns\TextColumn::make('tipo_attivita')
                    ->label('Tipo attività'),
                Tables\Columns\TextColumn::make('immobile.codice')
                    ->label('Immobile'),
                Tables\Columns\TextColumn::make('esito')
                    ->badge(),
                Tables\Columns\TextColumn::make('prossimo_richiamo')
                    ->label('Prossimo richiamo')
                    ->date('d/m/Y'),
            ])
            ->actions([
                Tables\Actions\Action::make('modifica')
                    ->icon('heroicon-o-pencil-square')
                    ->url(fn ($record): string => AttivitaResource::getUrl('edit', ['record' => $record])),
            ]);
    }
}

<?php

namespace App\Filament\Resources\ImmobileResource\RelationManagers;

use App\Models\Opzione;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\SoftDeletingScope;

class ScadenzeRelationManager extends RelationManager
{
    protected static string $relationship = 'scadenze';

    public function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Select::make('tipo_scadenza')
                    ->options(fn () => Opzione::valoriPer('TIPO_SCADENZA'))
                    ->required()
                    ->native(false),
                Forms\Components\DatePicker::make('data')
                    ->required()
                    ->native(false),
                Forms\Components\Select::make('priorita')
                    ->options(fn () => Opzione::valoriPer('PRIORITA'))
                    ->native(false),
                Forms\Components\Toggle::make('completata'),
                Forms\Components\TextInput::make('responsabile')
                    ->label('Responsabile / riferimento'),
                Forms\Components\Textarea::make('note')
                    ->columnSpanFull(),
            ])
            ->columns(2);
    }

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('tipo_scadenza')
            ->columns([
                Tables\Columns\TextColumn::make('tipo_scadenza'),
                Tables\Columns\TextColumn::make('data')
                    ->date('d/m/Y')
                    ->sortable(),
                Tables\Columns\TextColumn::make('priorita')
                    ->badge()
                    ->color(fn (?string $state): string => match ($state) {
                        'Alta' => 'danger',
                        'Media' => 'warning',
                        'Bassa' => 'gray',
                        default => 'gray',
                    }),
                Tables\Columns\IconColumn::make('completata')
                    ->boolean(),
                Tables\Columns\TextColumn::make('responsabile'),
            ])
            ->defaultSort('data')
            ->filters([
                Tables\Filters\TernaryFilter::make('completata'),
            ])
            ->headerActions([
                Tables\Actions\CreateAction::make(),
            ])
            ->actions([
                Tables\Actions\EditAction::make(),
                Tables\Actions\DeleteAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }
}

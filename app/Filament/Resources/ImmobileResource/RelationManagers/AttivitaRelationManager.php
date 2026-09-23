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

class AttivitaRelationManager extends RelationManager
{
    protected static string $relationship = 'attivita';

    public function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\DatePicker::make('data')
                    ->required()
                    ->default(now())
                    ->native(false),
                Forms\Components\Select::make('tipo_attivita')
                    ->options(fn () => Opzione::valoriPer('TIPO_ATTIVITA'))
                    ->required()
                    ->native(false),
                Forms\Components\TextInput::make('cliente_contatto')
                    ->label('Cliente / contatto'),
                Forms\Components\TextInput::make('telefono')
                    ->tel(),
                Forms\Components\Select::make('esito')
                    ->options(fn () => Opzione::valoriPer('ESITO'))
                    ->native(false),
                Forms\Components\DatePicker::make('prossimo_richiamo')
                    ->label('Prossimo richiamo')
                    ->native(false),
                Forms\Components\Textarea::make('note')
                    ->columnSpanFull(),
            ])
            ->columns(2);
    }

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('tipo_attivita')
            ->columns([
                Tables\Columns\TextColumn::make('data')
                    ->date('d/m/Y')
                    ->sortable(),
                Tables\Columns\TextColumn::make('tipo_attivita'),
                Tables\Columns\TextColumn::make('cliente_contatto'),
                Tables\Columns\TextColumn::make('esito')
                    ->badge(),
                Tables\Columns\TextColumn::make('prossimo_richiamo')
                    ->date('d/m/Y'),
            ])
            ->defaultSort('data', 'desc')
            ->filters([
                //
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

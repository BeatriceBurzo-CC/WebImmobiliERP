<?php

namespace App\Filament\Resources;

use App\Filament\Resources\AttivitaResource\Pages;
use App\Models\Attivita;
use App\Models\Opzione;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class AttivitaResource extends Resource
{
    protected static ?string $model = Attivita::class;

    protected static ?string $navigationIcon = 'heroicon-o-phone';

    protected static ?string $navigationLabel = 'Attività';

    protected static ?string $modelLabel = 'attività';

    protected static ?string $pluralModelLabel = 'attività';

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Select::make('immobile_id')
                    ->label('Immobile')
                    ->relationship('immobile', 'codice')
                    ->getOptionLabelFromRecordUsing(fn ($record) => "{$record->codice} — {$record->titolo}")
                    ->searchable()
                    ->preload(),
                Forms\Components\Select::make('cliente_id')
                    ->label('Cliente')
                    ->relationship('cliente', 'id')
                    ->getOptionLabelFromRecordUsing(fn ($record): string => $record->nominativo)
                    ->searchable(['nome', 'cognome', 'ragione_sociale'])
                    ->preload(),
                Forms\Components\DatePicker::make('data')
                    ->required()
                    ->default(now())
                    ->native(false),
                Forms\Components\Select::make('tipo_attivita')
                    ->label('Tipo attività')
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
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('data')
                    ->date('d/m/Y')
                    ->sortable(),
                Tables\Columns\TextColumn::make('immobile.codice')
                    ->label('Immobile')
                    ->url(fn (Attivita $record): ?string => $record->immobile_id
                        ? ImmobileResource::getUrl('edit', ['record' => $record->immobile_id])
                        : null)
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('tipo_attivita')
                    ->label('Tipo attività')
                    ->searchable(),
                Tables\Columns\TextColumn::make('cliente.nominativo')
                    ->label('Cliente')
                    ->searchable(),
                Tables\Columns\TextColumn::make('cliente_contatto')
                    ->label('Cliente')
                    ->searchable(),
                Tables\Columns\TextColumn::make('telefono')
                    ->searchable(),
                Tables\Columns\TextColumn::make('esito')
                    ->badge(),
                Tables\Columns\TextColumn::make('prossimo_richiamo')
                    ->label('Prossimo richiamo')
                    ->date('d/m/Y')
                    ->sortable()
                    ->color(fn (?string $state) => $state && now()->greaterThan($state) ? 'danger' : null),
            ])
            ->defaultSort('data', 'desc')
            ->filters([
                Tables\Filters\SelectFilter::make('tipo_attivita')
                    ->options(fn () => Opzione::valoriPer('TIPO_ATTIVITA')),
                Tables\Filters\SelectFilter::make('esito')
                    ->options(fn () => Opzione::valoriPer('ESITO')),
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

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListAttivitas::route('/'),
            'create' => Pages\CreateAttivita::route('/create'),
            'edit' => Pages\EditAttivita::route('/{record}/edit'),
        ];
    }

    public static function getNavigationBadge(): ?string
    {
        return static::getModel()::whereDate('prossimo_richiamo', '<=', now())
            ->whereNotNull('prossimo_richiamo')
            ->count() ?: null;
    }

    public static function getNavigationBadgeColor(): ?string
    {
        return 'danger';
    }
}

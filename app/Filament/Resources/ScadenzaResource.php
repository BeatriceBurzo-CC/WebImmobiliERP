<?php

namespace App\Filament\Resources;

use App\Filament\Resources\ScadenzaResource\Pages;
use App\Models\Opzione;
use App\Models\Scadenza;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class ScadenzaResource extends Resource
{
    protected static ?string $model = Scadenza::class;

    protected static ?string $navigationIcon = 'heroicon-o-calendar-days';

    protected static ?string $navigationLabel = 'Scadenze';

    protected static ?string $modelLabel = 'scadenza';

    protected static ?string $pluralModelLabel = 'scadenze';

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Select::make('immobile_id')
                    ->label('Immobile')
                    ->relationship('immobile', 'codice')
                    ->getOptionLabelFromRecordUsing(fn ($record) => "{$record->codice} — {$record->titolo}")
                    ->searchable()
                    ->preload()
                    ->required(),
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
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('immobile.codice')
                    ->label('Immobile')
                    ->description(fn (Scadenza $record) => $record->immobile?->titolo)
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('tipo_scadenza')
                    ->label('Tipo scadenza')
                    ->searchable(),
                Tables\Columns\TextColumn::make('data')
                    ->date('d/m/Y')
                    ->sortable(),
                Tables\Columns\TextColumn::make('data')
                    ->label('Giorni mancanti')
                    ->state(fn (Scadenza $record) => $record->completata ? '—' : now()->diffInDays($record->data, false))
                    ->color(fn (Scadenza $record) => ! $record->completata && now()->greaterThan($record->data) ? 'danger' : 'gray'),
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
                Tables\Columns\TextColumn::make('responsabile')
                    ->searchable(),
            ])
            ->defaultSort('data')
            ->emptyStateHeading('Non sono presenti scadenze')
            ->filters([
                Tables\Filters\TernaryFilter::make('completata'),
                Tables\Filters\SelectFilter::make('tipo_scadenza')
                    ->options(fn () => Opzione::valoriPer('TIPO_SCADENZA')),
                Tables\Filters\SelectFilter::make('priorita')
                    ->options(fn () => Opzione::valoriPer('PRIORITA')),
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
            'index' => Pages\ListScadenzas::route('/'),
            'create' => Pages\CreateScadenza::route('/create'),
            'edit' => Pages\EditScadenza::route('/{record}/edit'),
        ];
    }

    public static function getNavigationBadge(): ?string
    {
        return static::getModel()::where('completata', false)
            ->where('data', '<=', now()->addDays(30))
            ->count() ?: null;
    }

    public static function getNavigationBadgeColor(): ?string
    {
        return 'danger';
    }
}

<?php

namespace App\Filament\Resources;

use App\Filament\Resources\ClienteResource\Pages;
use App\Filament\Resources\ClienteResource\RelationManagers;
use App\Models\Cliente;
use App\Models\Immobile;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;

class ClienteResource extends Resource
{
    protected static ?string $model = Cliente::class;

    protected static ?string $slug = 'clienti';

    protected static ?string $navigationIcon = 'heroicon-o-user-group';

    protected static ?string $navigationLabel = 'Clienti';

    protected static ?string $modelLabel = 'cliente';

    protected static ?string $pluralModelLabel = 'clienti';

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Tabs::make('cliente')
                    ->columnSpanFull()
                    ->tabs([
                        Forms\Components\Tabs\Tab::make('Anagrafica')
                            ->schema([
                                Forms\Components\Select::make('tipo_cliente')
                                    ->label('Tipo cliente')
                                    ->options(['Persona' => 'Persona', 'Azienda' => 'Azienda'])
                                    ->default('Persona')
                                    ->required()
                                    ->native(false)
                                    ->live(),
                                Forms\Components\TextInput::make('nome')
                                    ->visible(fn (Forms\Get $get): bool => $get('tipo_cliente') === 'Persona'),
                                Forms\Components\TextInput::make('cognome')
                                    ->visible(fn (Forms\Get $get): bool => $get('tipo_cliente') === 'Persona'),
                                Forms\Components\TextInput::make('ragione_sociale')
                                    ->label('Ragione sociale')
                                    ->visible(fn (Forms\Get $get): bool => $get('tipo_cliente') === 'Azienda'),
                                Forms\Components\TextInput::make('codice_fiscale')
                                    ->label('Codice fiscale'),
                                Forms\Components\TextInput::make('partita_iva')
                                    ->label('Partita IVA')
                                    ->visible(fn (Forms\Get $get): bool => $get('tipo_cliente') === 'Azienda'),
                                Forms\Components\Select::make('immobili_ids')
                                    ->label('Immobili collegati')
                                    ->multiple()
                                    ->searchable()
                                    ->preload()
                                    ->options(fn (): array => Immobile::query()
                                        ->orderBy('codice')
                                        ->get()
                                        ->mapWithKeys(fn (Immobile $immobile): array => [
                                            $immobile->getKey() => "{$immobile->codice} — {$immobile->titolo}",
                                        ])
                                        ->all())
                                    ->helperText('Puoi collegare uno o più immobili a questo cliente.')
                                    ->columnSpanFull(),
                            ])
                            ->columns(3),
                        Forms\Components\Tabs\Tab::make('Contatti')
                            ->schema([
                                Forms\Components\TextInput::make('email')->email(),
                                Forms\Components\TextInput::make('telefono')->tel(),
                                Forms\Components\TextInput::make('telefono_secondario')
                                    ->label('Telefono secondario')
                                    ->tel(),
                                Forms\Components\TextInput::make('indirizzo'),
                                Forms\Components\TextInput::make('citta'),
                                Forms\Components\TextInput::make('cap'),
                            ])
                            ->columns(3),
                        Forms\Components\Tabs\Tab::make('Note')
                            ->schema([
                                Forms\Components\Textarea::make('note')
                                    ->columnSpanFull()
                                    ->rows(6),
                            ]),
                    ]),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('nominativo')
                    ->label('Cliente')
                    ->searchable(['nome', 'cognome', 'ragione_sociale'])
                    ->sortable(),
                Tables\Columns\TextColumn::make('tipo_cliente')
                    ->label('Tipo')
                    ->badge(),
                Tables\Columns\TextColumn::make('telefono')
                    ->searchable(),
                Tables\Columns\TextColumn::make('email')
                    ->searchable(),
                Tables\Columns\TextColumn::make('immobili_count')
                    ->counts('immobili')
                    ->label('Immobili'),
                Tables\Columns\TextColumn::make('attivita_count')
                    ->counts('attivita')
                    ->label('Attività'),
                Tables\Columns\TextColumn::make('updated_at')
                    ->dateTime('d/m/Y H:i')
                    ->sortable()
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->defaultSort('updated_at', 'desc')
            ->emptyStateHeading('Non ci sono clienti al momento')
            ->actions([
                Tables\Actions\EditAction::make(),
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
            RelationManagers\ImmobiliRelationManager::class,
            RelationManagers\AttivitaRelationManager::class,
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListClienti::route('/'),
            'create' => Pages\CreateCliente::route('/create'),
            'edit' => Pages\EditCliente::route('/{record}/edit'),
        ];
    }

    public static function getGloballySearchableAttributes(): array
    {
        return ['nome', 'cognome', 'ragione_sociale', 'email', 'telefono'];
    }
}

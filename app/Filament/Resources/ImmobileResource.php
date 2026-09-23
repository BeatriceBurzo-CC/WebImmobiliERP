<?php

namespace App\Filament\Resources;

use App\Filament\Resources\ImmobileResource\Pages;
use App\Filament\Resources\ImmobileResource\RelationManagers;
use App\Models\Immobile;
use App\Models\Opzione;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\SoftDeletingScope;

class ImmobileResource extends Resource
{
    protected static ?string $model = Immobile::class;

    protected static ?string $navigationIcon = 'heroicon-o-building-office-2';

    protected static ?string $navigationLabel = 'Immobili';

    protected static ?string $modelLabel = 'immobile';

    protected static ?string $pluralModelLabel = 'immobili';

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Tabs::make('immobile')
                    ->columnSpanFull()
                    ->tabs([
                        Forms\Components\Tabs\Tab::make('Dati principali')
                            ->schema([
                                Forms\Components\TextInput::make('codice')
                                    ->required()
                                    ->unique(ignoreRecord: true)
                                    ->helperText('Codice univoco, non modificarlo dopo la creazione (es. WEB-2026-001).'),
                                Forms\Components\Select::make('stato')
                                    ->options(fn () => Opzione::valoriPer('STATO'))
                                    ->native(false),
                                Forms\Components\Select::make('contratto')
                                    ->options(fn () => Opzione::valoriPer('CONTRATTO'))
                                    ->native(false),
                                Forms\Components\Select::make('tipologia')
                                    ->options(fn () => Opzione::valoriPer('TIPOLOGIA'))
                                    ->native(false),
                                Forms\Components\TextInput::make('titolo')
                                    ->required()
                                    ->columnSpanFull(),
                                Forms\Components\TextInput::make('indirizzo'),
                                Forms\Components\TextInput::make('zona_comune')
                                    ->label('Zona / Comune'),
                                Forms\Components\TextInput::make('prezzo_richiesto')
                                    ->numeric()
                                    ->prefix('€'),
                                Forms\Components\TextInput::make('prezzo_pubblicato')
                                    ->numeric()
                                    ->prefix('€'),
                                Forms\Components\TextInput::make('superficie_mq')
                                    ->label('Superficie mq')
                                    ->numeric(),
                                Forms\Components\TextInput::make('locali')
                                    ->numeric(),
                                Forms\Components\TextInput::make('camere')
                                    ->numeric(),
                                Forms\Components\TextInput::make('bagni')
                                    ->numeric(),
                            ])
                            ->columns(3),

                        Forms\Components\Tabs\Tab::make('Proprietario e contatti')
                            ->schema([
                                Forms\Components\TextInput::make('proprietario'),
                                Forms\Components\TextInput::make('telefono')
                                    ->tel(),
                                Forms\Components\TextInput::make('email')
                                    ->email(),
                                Forms\Components\TextInput::make('referente_nota')
                                    ->label('Referente / Nota chiave')
                                    ->columnSpanFull(),
                            ])
                            ->columns(3),

                        Forms\Components\Tabs\Tab::make('Caratteristiche')
                            ->schema([
                                Forms\Components\TextInput::make('box_posto_auto')
                                    ->label('Box / Posto auto'),
                                Forms\Components\TextInput::make('piano'),
                                Forms\Components\TextInput::make('ascensore'),
                                Forms\Components\TextInput::make('classe_energetica'),
                                Forms\Components\DatePicker::make('data_acquisizione')
                                    ->native(false),
                                Forms\Components\DatePicker::make('scadenza_incarico')
                                    ->native(false),
                            ])
                            ->columns(3),

                        Forms\Components\Tabs\Tab::make('Documentazione')
                            ->schema([
                                Forms\Components\Select::make('stato_documenti')
                                    ->label('Documenti')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->native(false),
                                Forms\Components\Select::make('ape')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->native(false),
                                Forms\Components\Select::make('planimetria')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->native(false),
                                Forms\Components\Select::make('atto_provenienza')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->native(false),
                                Forms\Components\Select::make('incarico_firmato')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->native(false),
                                Forms\Components\Select::make('visura_catastale')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->native(false),
                                Forms\Components\Select::make('conformita_urbanistica')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->native(false),
                                Forms\Components\Select::make('pubblicato_portali')
                                    ->label('Pubblicato sui portali')
                                    ->options(['Sì' => 'Sì', 'No' => 'No'])
                                    ->native(false),
                                Forms\Components\TextInput::make('link_annuncio')
                                    ->label('Link annuncio')
                                    ->url()
                                    ->columnSpanFull(),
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
                Tables\Columns\TextColumn::make('codice')
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('titolo')
                    ->searchable()
                    ->limit(30),
                Tables\Columns\TextColumn::make('stato')
                    ->badge()
                    ->color(fn (?string $state): string => match ($state) {
                        'In vendita' => 'success',
                        'In trattativa' => 'warning',
                        'In acquisizione' => 'gray',
                        'Sospeso' => 'danger',
                        'Venduto' => 'primary',
                        'Ritirato' => 'secondary',
                        default => 'gray',
                    }),
                Tables\Columns\TextColumn::make('tipologia')
                    ->searchable(),
                Tables\Columns\TextColumn::make('zona_comune')
                    ->label('Zona / Comune')
                    ->searchable(),
                Tables\Columns\TextColumn::make('prezzo_richiesto')
                    ->money('EUR')
                    ->sortable(),
                Tables\Columns\TextColumn::make('superficie_mq')
                    ->label('Mq')
                    ->numeric()
                    ->sortable(),
                Tables\Columns\TextColumn::make('scadenza_incarico')
                    ->label('Scad. incarico')
                    ->date('d/m/Y')
                    ->sortable(),
                Tables\Columns\TextColumn::make('updated_at')
                    ->dateTime('d/m/Y H:i')
                    ->sortable()
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('stato')
                    ->options(fn () => Opzione::valoriPer('STATO')),
                Tables\Filters\SelectFilter::make('tipologia')
                    ->options(fn () => Opzione::valoriPer('TIPOLOGIA')),
                Tables\Filters\SelectFilter::make('contratto')
                    ->options(fn () => Opzione::valoriPer('CONTRATTO')),
            ])
            ->defaultSort('updated_at', 'desc')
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
            RelationManagers\ScadenzeRelationManager::class,
            RelationManagers\AttivitaRelationManager::class,
            RelationManagers\DocumentiRelationManager::class,
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListImmobiles::route('/'),
            'create' => Pages\CreateImmobile::route('/create'),
            'edit' => Pages\EditImmobile::route('/{record}/edit'),
        ];
    }

    public static function getGloballySearchableAttributes(): array
    {
        return ['codice', 'titolo', 'indirizzo', 'zona_comune'];
    }
}

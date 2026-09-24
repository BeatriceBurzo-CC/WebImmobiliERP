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
                                    ->default(fn (): string => Immobile::nextCodice())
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
                                    ->label('Nome immobile')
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
                                Forms\Components\Select::make('cliente_id')
                                    ->label('Cliente / proprietario')
                                    ->relationship('cliente', 'id')
                                    ->getOptionLabelFromRecordUsing(fn ($record): string => $record->nominativo)
                                    ->searchable(['nome', 'cognome', 'ragione_sociale'])
                                    ->preload(),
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
                                static::documentsUpload(),
                                Forms\Components\Select::make('stato_documenti')
                                    ->label('Stato documenti')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->disabled()
                                    ->visibleOn('edit'),
                                Forms\Components\Select::make('ape')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->disabled()
                                    ->visibleOn('edit'),
                                Forms\Components\Select::make('planimetria')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->disabled()
                                    ->visibleOn('edit'),
                                Forms\Components\Select::make('atto_provenienza')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->disabled()
                                    ->visibleOn('edit'),
                                Forms\Components\Select::make('incarico_firmato')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->disabled()
                                    ->visibleOn('edit'),
                                Forms\Components\Select::make('visura_catastale')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->disabled()
                                    ->visibleOn('edit'),
                                Forms\Components\Select::make('conformita_urbanistica')
                                    ->options(fn () => Opzione::valoriPer('DOCUMENTI'))
                                    ->disabled()
                                    ->visibleOn('edit'),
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

    protected static function documentsUpload(): Forms\Components\FileUpload
    {
        return Forms\Components\FileUpload::make('documenti_upload')
            ->label('Documenti')
            ->multiple()
            ->storeFileNamesIn('documenti_nomi_originali')
            ->disk('public')
            ->directory('documenti-immobili')
            ->acceptedFileTypes(['application/pdf', 'image/jpeg', 'image/png'])
            ->maxSize(10240)
            ->helperText('PDF, JPG o PNG, massimo 10 MB. Usa il suffisso dopo "_" per indicare il tipo: _APE, _PLANIMETRIA, _ATTO_PROVENIENZA, _INCARICO_FIRMATO, _VISURA_CATASTALE o _CONFORMITA_URBANISTICA.')
            ->visibleOn('create');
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
                Tables\Columns\TextColumn::make('cliente.nominativo')
                    ->label('Cliente')
                    ->searchable(),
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
            ->emptyStateHeading('Non ci sono immobili al momento')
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

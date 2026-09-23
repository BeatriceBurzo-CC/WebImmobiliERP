<?php

namespace App\Filament\Resources;

use App\Filament\Resources\OpzioneResource\Pages;
use App\Filament\Resources\OpzioneResource\RelationManagers;
use App\Models\Opzione;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\SoftDeletingScope;

class OpzioneResource extends Resource
{
    protected static ?string $model = Opzione::class;

    protected static ?string $navigationIcon = 'heroicon-o-adjustments-horizontal';

    protected static ?string $navigationLabel = 'Liste (Impostazioni)';

    protected static ?string $navigationGroup = 'Impostazioni';

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Select::make('categoria')
                    ->options([
                        'STATO' => 'Stato',
                        'TIPOLOGIA' => 'Tipologia',
                        'CONTRATTO' => 'Contratto',
                        'DOCUMENTI' => 'Documenti',
                        'PRIORITA' => 'Priorità',
                        'TIPO_SCADENZA' => 'Tipo scadenza',
                        'TIPO_ATTIVITA' => 'Tipo attività',
                        'ESITO' => 'Esito',
                    ])
                    ->required()
                    ->native(false),
                Forms\Components\TextInput::make('valore')
                    ->required(),
                Forms\Components\TextInput::make('ordine')
                    ->required()
                    ->numeric()
                    ->default(0),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('categoria')
                    ->badge()
                    ->searchable(),
                Tables\Columns\TextColumn::make('valore')
                    ->searchable(),
                Tables\Columns\TextColumn::make('ordine')
                    ->numeric()
                    ->sortable(),
            ])
            ->defaultSort('categoria')
            ->filters([
                Tables\Filters\SelectFilter::make('categoria')
                    ->options([
                        'STATO' => 'Stato',
                        'TIPOLOGIA' => 'Tipologia',
                        'CONTRATTO' => 'Contratto',
                        'DOCUMENTI' => 'Documenti',
                        'PRIORITA' => 'Priorità',
                        'TIPO_SCADENZA' => 'Tipo scadenza',
                        'TIPO_ATTIVITA' => 'Tipo attività',
                        'ESITO' => 'Esito',
                    ]),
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
            'index' => Pages\ListOpziones::route('/'),
            'create' => Pages\CreateOpzione::route('/create'),
            'edit' => Pages\EditOpzione::route('/{record}/edit'),
        ];
    }
}

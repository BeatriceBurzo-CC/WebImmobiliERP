<?php

namespace App\Filament\Resources\ImmobileResource\RelationManagers;

use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\SoftDeletingScope;

class DocumentiRelationManager extends RelationManager
{
    protected static string $relationship = 'documenti';

    protected static ?string $title = 'Documenti e foto';

    /**
     * Cartelle riprese dalla guida operativa dell'archivio originale.
     */
    protected const CATEGORIE = [
        'FOTO' => 'Foto',
        'PLANIMETRIE' => 'Planimetrie',
        'DOCUMENTI PROPRIETA' => 'Documenti proprietà',
        'INCARICO' => 'Incarico',
        'VISURE E CATASTO' => 'Visure e catasto',
        'APE' => 'APE',
        'PUBBLICITA' => 'Pubblicità',
        'PROPOSTE' => 'Proposte',
        'COMPROMESSO' => 'Compromesso',
        'ROGITO' => 'Rogito',
    ];

    public function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Select::make('categoria')
                    ->options(self::CATEGORIE)
                    ->required()
                    ->native(false),
                Forms\Components\FileUpload::make('percorso_file')
                    ->label('File')
                    ->disk('public')
                    ->directory('documenti-immobili')
                    ->required()
                    ->preserveFilenames()
                    ->downloadable()
                    ->openable(),
            ]);
    }

    public function table(Table $table): Table
    {
        return $table
            ->recordTitleAttribute('nome_originale')
            ->columns([
                Tables\Columns\TextColumn::make('categoria')
                    ->badge(),
                Tables\Columns\TextColumn::make('nome_originale')
                    ->label('File'),
                Tables\Columns\TextColumn::make('caricatoDa.name')
                    ->label('Caricato da'),
                Tables\Columns\TextColumn::make('created_at')
                    ->label('Caricato il')
                    ->dateTime('d/m/Y H:i'),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('categoria')
                    ->options(self::CATEGORIE),
            ])
            ->headerActions([
                Tables\Actions\CreateAction::make()
                    ->mutateFormDataUsing(function (array $data): array {
                        $data['nome_originale'] = basename($data['percorso_file']);
                        $data['caricato_da_id'] = auth()->id();

                        return $data;
                    }),
            ])
            ->actions([
                Tables\Actions\Action::make('apri')
                    ->label('Apri')
                    ->icon('heroicon-o-arrow-top-right-on-square')
                    ->url(fn ($record) => asset('storage/'.$record->percorso_file))
                    ->openUrlInNewTab(),
                Tables\Actions\DeleteAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }
}

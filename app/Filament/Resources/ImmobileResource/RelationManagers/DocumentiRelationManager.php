<?php

namespace App\Filament\Resources\ImmobileResource\RelationManagers;

use App\Models\Documento;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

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
        'CONFORMITA URBANISTICA' => 'Conformita urbanistica',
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
                Forms\Components\FileUpload::make('percorso_file')
                    ->label('File')
                    ->storeFileNamesIn('nome_originale')
                    ->disk('public')
                    ->directory('documenti-immobili')
                    ->acceptedFileTypes(['application/pdf', 'image/jpeg', 'image/png'])
                    ->maxSize(10240)
                    ->required()
                    ->helperText('Usa il suffisso dopo "_" per indicare il tipo, ad esempio immobileviarossini_APE.pdf.')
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
                        $data['nome_originale'] ??= basename($data['percorso_file']);
                        $data['categoria'] = Documento::categoriaDaNomeFile($data['nome_originale']);

                        if ($data['categoria'] === null) {
                            Storage::disk('public')->delete($data['percorso_file']);

                            throw ValidationException::withMessages([
                                'data.percorso_file' => 'Il file deve terminare con un suffisso valido dopo "_", ad esempio immobileviarossini_APE.pdf.',
                            ]);
                        }

                        $data['caricato_da_id'] = auth()->id();

                        return $data;
                    })
                    ->after(fn () => $this->getOwnerRecord()->syncDocumentStatuses()),
            ])
            ->actions([
                Tables\Actions\Action::make('apri')
                    ->label('Apri')
                    ->icon('heroicon-o-arrow-top-right-on-square')
                    ->url(fn ($record) => asset('storage/'.$record->percorso_file))
                    ->openUrlInNewTab(),
                Tables\Actions\DeleteAction::make()
                    ->after(fn () => $this->getOwnerRecord()->syncDocumentStatuses()),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }
}

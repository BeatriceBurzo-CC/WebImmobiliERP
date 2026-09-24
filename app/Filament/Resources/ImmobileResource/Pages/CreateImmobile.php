<?php

namespace App\Filament\Resources\ImmobileResource\Pages;

use App\Filament\Resources\ImmobileResource;
use App\Models\Documento;
use App\Models\Immobile;
use Filament\Resources\Pages\CreateRecord;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class CreateImmobile extends CreateRecord
{
    protected static string $resource = ImmobileResource::class;

    /**
     * @var array<int, array{categoria: string, nome_originale: string, percorso_file: string}>
     */
    protected array $uploadedDocuments = [];

    protected function mutateFormDataBeforeCreate(array $data): array
    {
        $uploadedPaths = $data['documenti_upload'] ?? [];
        $uploadedFileNames = $data['documenti_nomi_originali'] ?? [];
        $uploadedPaths = is_array($uploadedPaths) ? $uploadedPaths : [$uploadedPaths];
        $uploadedFileNames = is_array($uploadedFileNames) ? $uploadedFileNames : [];

        $this->uploadedDocuments = [];

        foreach ($uploadedPaths as $key => $path) {
            if (blank($path)) {
                continue;
            }

            $originalFileName = $uploadedFileNames[$key] ?? basename($path);
            $category = Documento::categoriaDaNomeFile($originalFileName);

            if ($category === null) {
                foreach ($uploadedPaths as $uploadedPath) {
                    Storage::disk('public')->delete($uploadedPath);
                }

                throw ValidationException::withMessages([
                    'data.documenti_upload' => 'Ogni documento deve terminare con un suffisso valido dopo "_", ad esempio immobileviarossini_APE.pdf.',
                ]);
            }

            $this->uploadedDocuments[] = [
                'categoria' => $category,
                'percorso_file' => $path,
                'nome_originale' => $originalFileName,
            ];
        }

        unset($data['documenti_upload'], $data['documenti_nomi_originali']);

        foreach (array_keys(Immobile::DOCUMENT_STATUS_FIELDS) as $field) {
            $data[$field] = 'Mancanti';
        }

        $data['stato_documenti'] = 'Mancanti';

        return $data;
    }

    protected function afterCreate(): void
    {
        foreach ($this->uploadedDocuments as $document) {
            $this->record->documenti()->create([
                'categoria' => $document['categoria'],
                'percorso_file' => $document['percorso_file'],
                'nome_originale' => $document['nome_originale'],
                'caricato_da_id' => auth()->id(),
            ]);
        }

        $this->record->syncDocumentStatuses();
    }
}

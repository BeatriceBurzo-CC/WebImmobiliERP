<?php

namespace App\Filament\Resources\ClienteResource\Pages;

use App\Filament\Resources\ClienteResource;
use Filament\Resources\Pages\EditRecord;

class EditCliente extends EditRecord
{
    protected static string $resource = ClienteResource::class;

    protected function mutateFormDataBeforeFill(array $data): array
    {
        $data['immobili_ids'] = $this->record->immobili()->pluck('id')->all();

        return $data;
    }

    protected function afterSave(): void
    {
        $this->record->syncImmobili($this->data['immobili_ids'] ?? []);
    }
}

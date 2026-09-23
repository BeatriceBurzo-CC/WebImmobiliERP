<?php

namespace App\Filament\Resources\ImmobileResource\Pages;

use App\Filament\Resources\ImmobileResource;
use Filament\Actions;
use Filament\Resources\Pages\EditRecord;

class EditImmobile extends EditRecord
{
    protected static string $resource = ImmobileResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Actions\DeleteAction::make(),
        ];
    }
}

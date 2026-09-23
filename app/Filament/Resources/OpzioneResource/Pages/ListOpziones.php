<?php

namespace App\Filament\Resources\OpzioneResource\Pages;

use App\Filament\Resources\OpzioneResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListOpziones extends ListRecords
{
    protected static string $resource = OpzioneResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Actions\CreateAction::make(),
        ];
    }
}

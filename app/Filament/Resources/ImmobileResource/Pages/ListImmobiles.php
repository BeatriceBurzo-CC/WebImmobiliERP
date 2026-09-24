<?php

namespace App\Filament\Resources\ImmobileResource\Pages;

use App\Filament\Resources\ImmobileResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListImmobiles extends ListRecords
{
    protected static string $resource = ImmobileResource::class;

    protected function getHeaderActions(): array
    {
        return [
            Actions\CreateAction::make()
                ->label('Nuovo immobile'),
        ];
    }

    public function getBreadcrumbs(): array
    {
        return [];
    }
}

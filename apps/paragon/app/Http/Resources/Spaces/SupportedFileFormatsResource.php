<?php

namespace App\Http\Resources\Spaces;

use App\Helpers\SpaceHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SupportedFileFormatsResource extends JsonResource
{

    /** @return array{supportedFileFormats: array<string, list<string>>, fileTypeGroups: list<array{type: string, label: string, formats: list<array{key: string, label: string}>}>} */
    public function toArray(Request $request): array
    {
        $supportedFileFormats = $this->resource;

        $fileTypeGroups = SpaceHelper::fileTypeGroups($supportedFileFormats);

        return [
            'supportedFileFormats' => $supportedFileFormats,
            'fileTypeGroups' => $fileTypeGroups,
        ];
    }
}

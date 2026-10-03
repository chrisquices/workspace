<?php

namespace App\Http\Resources\Studio;

use App\Http\Resources\FileResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FilePickerDataResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $data = $this->resource;

        return [
            'recent' => FileResource::collection($data['recent']),
            'library' => [
                'albums' => [],
                'items' => FileResource::collection($data['library']),
            ],
        ];
    }
}

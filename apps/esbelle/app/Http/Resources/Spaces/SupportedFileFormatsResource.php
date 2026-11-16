<?php

namespace App\Http\Resources\Spaces;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SupportedFileFormatsResource extends JsonResource
{

    /** @return array<string, list<string>> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        return $resource;
    }
}

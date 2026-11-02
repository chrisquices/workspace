<?php

namespace App\Http\Resources\Zone;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ZoneDeletionResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $deleted = true;

        return [
            'deleted' => $deleted,
        ];
    }
}

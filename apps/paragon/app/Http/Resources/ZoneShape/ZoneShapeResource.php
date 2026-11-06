<?php

namespace App\Http\Resources\ZoneShape;

use App\Models\ZoneShape;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ZoneShape */
class ZoneShapeResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $shapeUid = $resource?->shape_uid;
        $description = $resource?->description;

        return [
            'shapeUid' => $shapeUid,
            'description' => $description,
        ];
    }
}

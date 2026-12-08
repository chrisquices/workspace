<?php

namespace App\Http\Resources\Spaces;

use App\Models\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Collection */
class CollectionResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $collection = $this->resource;

        $uid = $collection->uid;
        $name = $collection->name;
        $position = $collection->position;
        $empty = $collection->files_count === 0;

        return [
            'uid' => $uid,
            'name' => $name,
            'position' => $position,
            'empty' => $empty,
        ];
    }
}

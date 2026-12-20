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
        $icon = $collection->icon;
        $position = $collection->position;
        $itemCount = $this->whenCounted('files');
        $folders = $this->whenLoaded('folders', function () use ($collection, $request): array {
            return FolderResource::collection(resource: $collection->folders)->resolve(request: $request);
        });

        return [
            'uid' => $uid,
            'name' => $name,
            'icon' => $icon,
            'position' => $position,
            'itemCount' => $itemCount,
            'folders' => $folders,
        ];
    }
}

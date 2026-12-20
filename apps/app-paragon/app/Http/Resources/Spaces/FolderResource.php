<?php

namespace App\Http\Resources\Spaces;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FolderResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $folder = $this->resource;

        $uid = $folder->uid;
        $name = $folder->name;
        $collectionUid = $folder->collection->uid;
        $itemCount = $this->whenCounted('children');
        $children = $this->whenLoaded('children', function () use ($folder, $request): array {
            return self::collection(resource: $folder->children)->resolve(request: $request);
        });

        return [
            'uid' => $uid,
            'name' => $name,
            'collectionUid' => $collectionUid,
            'itemCount' => $itemCount,
            'children' => $children,
        ];
    }
}

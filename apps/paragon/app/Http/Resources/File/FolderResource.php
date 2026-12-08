<?php

namespace App\Http\Resources\File;

use App\Helpers\FileHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FolderResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $file = $this->resource;

        // UID
        $uid = $file->uid;
        $collectionUid = $file->collection->uid;

        // Name
        $name = $file->name;

        // Children
        $children = $this->whenLoaded('children', function () use ($file, $request): array {
            return self::collection(resource: $file->children)->resolve(request: $request);
        });

        // Size
        $size = $file->size;
        $sizeFormatted = FileHelper::formatSize($size);

        return [

            // UID
            'uid' => $uid,
            'collectionUid' => $collectionUid,

            // Name
            'name' => $name,

            // Children
            'children' => $children,

            // Size
            'size' => $size,
            'sizeFormatted' => $sizeFormatted,
        ];
    }
}

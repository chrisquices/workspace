<?php

namespace App\Http\Resources\Spaces;

use App\Models\Space;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Space */
class SpaceResource extends JsonResource
{
    /**
     * @param  list<array<string, mixed>>  $collections
     * @param  list<array<string, mixed>>  $folders
     * @return array<string, mixed>
     */
    public function resolveWithCollections(array $collections, array $folders): array
    {
        $foldersByCollection = [];

        foreach ($folders as $folder) {
            $foldersByCollection[$folder['collectionUid']][] = $folder;
        }

        foreach ($collections as $index => $collection) {
            $collections[$index]['folders'] = $foldersByCollection[$collection['uid']] ?? [];
        }

        return [...$this->resolve(), 'collections' => $collections];
    }

    /** @return array{uid: string, name: string, allowedExtensions: list<string>} */
    public function toArray(Request $request): array
    {
        $space = $this->resource;

        $uid = $space->uid;
        $name = $space->name;
        $allowedExtensions = $space->allowed_extensions;

        return [
            'uid' => $uid,
            'name' => $name,
            'allowedExtensions' => $allowedExtensions,
        ];
    }
}

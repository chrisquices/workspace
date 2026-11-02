<?php

namespace App\Http\Resources\Zone;

use App\Http\Resources\ZoneShape\ZoneShapeResource;
use App\Models\Zone;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Zone */
class ZoneResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $uid = $resource->uid;
        $name = $resource->name;
        $document = $resource->document;
        $settings = $resource->settings;
        $shapes = $this->whenLoaded('shapes', fn () => ZoneShapeResource::collection($resource->shapes)->resolve($request));

        return [
            'uid' => $uid,
            'name' => $name,
            'document' => $document,
            'settings' => $settings,
            'shapes' => $shapes,
        ];
    }
}

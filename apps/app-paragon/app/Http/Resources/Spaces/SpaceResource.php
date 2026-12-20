<?php

namespace App\Http\Resources\Spaces;

use App\Models\Space;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Space */
class SpaceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $space = $this->resource;

        $uid = $space->uid;
        $name = $space->name;
        $profileImageUrl = $space->profile_image_url ? url($space->profile_image_url) : null;
        $bannerImageUrl = $space->banner_image_url ? url($space->banner_image_url) : null;
        $allowedExtensions = $space->allowed_extensions;
        $collections = $this->whenLoaded('collections', function () use ($space, $request): array {
            return CollectionResource::collection(resource: $space->collections)->resolve(request: $request);
        });

        return [
            'uid' => $uid,
            'name' => $name,
            'type' => $space->type,
            'description' => $space->description,
            'icon' => $space->icon,
            'color' => $space->color,
            'profileImageUrl' => $profileImageUrl,
            'bannerImageUrl' => $bannerImageUrl,
            'allowedExtensions' => $allowedExtensions,
            'collections' => $collections,
        ];
    }
}

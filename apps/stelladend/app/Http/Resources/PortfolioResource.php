<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PortfolioResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $portfolio = $this->resource;

        // UID
        $uid = $this->whenHas('uid');

        // Name
        $name = $this->whenHas('name');

        // Mode
        $mode = $this->whenHas('mode');

        // Is Default
        $isDefault = $this->whenHas('is_default', function ($isDefault): bool {
            return (bool) $isDefault;
        });

        // Is Public
        $isPublic = $this->whenHas('is_public', function ($isPublic): bool {
            return (bool) $isPublic;
        });

        return [

            // UID
            'uid' => $uid,

            // Name
            'name' => $name,

            // Mode
            'mode' => $mode,

            // Is Default
            'isDefault' => $isDefault,

            // Is Public
            'isPublic' => $isPublic,
        ];
    }
}

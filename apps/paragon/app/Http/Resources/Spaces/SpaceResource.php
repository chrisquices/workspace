<?php

namespace App\Http\Resources\Spaces;

use App\Models\Space;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Space */
class SpaceResource extends JsonResource
{

    /** @return array{uid: string, name: string, allowedExtensions: list<string>} */
    public function toArray(Request $request): array
    {
        return [
            'uid' => $this->uid,
            'name' => $this->name,
            'allowedExtensions' => $this->allowed_extensions,
        ];
    }
}

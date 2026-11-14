<?php

namespace App\Http\Resources\Library;

use App\Models\Library;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Library */
class LibraryResource extends JsonResource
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

<?php

namespace App\Http\Resources\File;

use App\Models\File;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin File */
class TrashFileResource extends JsonResource
{
    /** @return array{uid: string, name: string, folder: bool, deletedAt: ?string} */
    public function toArray(Request $request): array
    {
        return [
            'uid' => $this->uid,
            'name' => $this->name,
            'folder' => $this->mime_type === 'inode/directory',
            'deletedAt' => $this->deleted_at?->format('M j, Y'),
        ];
    }
}

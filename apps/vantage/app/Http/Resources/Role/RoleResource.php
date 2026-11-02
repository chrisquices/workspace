<?php

namespace App\Http\Resources\Role;

use App\Http\Resources\Permission\PermissionResource;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Role */
class RoleResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $id = $resource->id;
        $name = $resource->name;
        $permissions = PermissionResource::collection($this->whenLoaded('permissions'));

        return [
            'id' => $id,
            'name' => $name,
            'permissions' => $permissions,
        ];
    }
}

<?php

namespace App\Http\Resources\Permission;

use App\Models\Permission;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Permission */
class PermissionResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $id = $resource->id;
        $name = $resource->name;
        $module = $resource->module;
        $label = $resource->label;

        return [
            'id' => $id,
            'name' => $name,
            'module' => $module,
            'label' => $label,
        ];
    }
}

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
        $id = $this->resource->id;
        $name = $this->resource->name;
        $module = $this->resource->module;
        $label = $this->resource->label;

        return [
            'id' => $id,
            'name' => $name,
            'module' => $module,
            'label' => $label,
        ];
    }
}

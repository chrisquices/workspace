<?php

namespace App\Http\Resources\User;

use App\Http\Resources\Role\RoleResource;
use App\Http\Resources\Staff\StaffResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class UserResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $id = $this->resource->id;
        $name = $this->resource->name;
        $email = $this->resource->email;
        $emailVerifiedAt = $this->resource->email_verified_at;
        $createdAt = $this->resource->created_at;
        $updatedAt = $this->resource->updated_at;
        $roles = RoleResource::collection($this->whenLoaded('roles'));
        $staff = $this->whenLoaded('staff', function () {
            return $this->resource->staff === null ? null : StaffResource::make($this->resource->staff);
        });

        return [
            'id' => $id,
            'name' => $name,
            'email' => $email,
            'emailVerifiedAt' => $emailVerifiedAt,
            'createdAt' => $createdAt,
            'updatedAt' => $updatedAt,
            'roles' => $roles,
            'staff' => $staff,
        ];
    }
}

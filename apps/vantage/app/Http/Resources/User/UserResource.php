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
        $resource = $this->resource;

        $id = $resource->id;
        $name = $resource->name;
        $email = $resource->email;
        $emailVerifiedAt = $resource->email_verified_at;
        $createdAt = $resource->created_at;
        $updatedAt = $resource->updated_at;
        $roles = RoleResource::collection($this->whenLoaded('roles'));
        $staff = $this->whenLoaded('staff', function () use ($resource) {
            return $resource->staff === null ? null : StaffResource::make($resource->staff);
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

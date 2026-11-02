<?php

namespace App\Http\Resources\Staff;

use App\Models\Staff;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Staff */
class StaffResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $uid = $resource->uid;
        $name = $resource->name;
        $lastName = $resource->last_name;
        $status = $resource->status;
        $userId = $resource->user_id;

        return [
            'uid' => $uid,
            'name' => $name,
            'lastName' => $lastName,
            'status' => $status,
            'userId' => $userId,
        ];
    }
}

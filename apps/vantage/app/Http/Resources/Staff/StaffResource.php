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
        $uid = $this->resource->uid;
        $name = $this->resource->name;
        $lastName = $this->resource->last_name;
        $status = $this->resource->status;
        $userId = $this->resource->user_id;

        return [
            'uid' => $uid,
            'name' => $name,
            'lastName' => $lastName,
            'status' => $status,
            'userId' => $userId,
        ];
    }
}

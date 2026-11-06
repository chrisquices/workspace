<?php

namespace App\Http\Resources\Auth\Status;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StatusResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $status = $resource['status'];
        $canResetPassword = $resource['canResetPassword'];

        return [
            'status' => $status,
            'canResetPassword' => $canResetPassword,
        ];
    }
}

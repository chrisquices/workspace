<?php

namespace App\Http\Resources\Auth\ForgotPassword;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ForgotPasswordResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $status = $resource->session()->get('status');

        return [
            'status' => $status,
        ];
    }
}

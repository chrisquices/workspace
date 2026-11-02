<?php

namespace App\Http\Resources\Auth\ForgotPassword;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ForgotPasswordResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $status = $this->resource->session()->get('status');

        return [
            'status' => $status,
        ];
    }
}

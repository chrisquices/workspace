<?php

namespace App\Http\Resources\Auth\Login;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Laravel\Fortify\Features;

class LoginResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $canResetPassword = Features::enabled(Features::resetPasswords());
        $status = $this->resource->session()->get('status');

        return [
            'canResetPassword' => $canResetPassword,
            'status' => $status,
        ];
    }
}

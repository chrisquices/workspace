<?php

namespace App\Http\Resources\Auth\ResetPassword;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Validation\Rules\Password;

class ResetPasswordResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $email = $this->resource->email;
        $token = $this->resource->route('token');
        $passwordRules = Password::defaults()->toPasswordRulesString();

        return [
            'email' => $email,
            'token' => $token,
            'passwordRules' => $passwordRules,
        ];
    }
}

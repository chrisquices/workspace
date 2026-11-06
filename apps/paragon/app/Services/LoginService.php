<?php

namespace App\Services;

use Laravel\Fortify\Features;

class LoginService
{

    /** @return array{status: mixed, canResetPassword: bool} */
    public function getStatus(mixed $status): array
    {
        $canResetPassword = Features::enabled(Features::resetPasswords());

        return [
            'status' => $status,
            'canResetPassword' => $canResetPassword,
        ];
    }
}

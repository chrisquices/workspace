<?php

namespace App\Services\Auth;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use SensitiveParameter;

class LoginService
{
    public function authenticate(string $email, #[SensitiveParameter] string $password): ?User
    {
        $user = User::where('email', $email)->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            return null;
        }

        if (config('hashing.rehash_on_login', true) && Hash::needsRehash($user->password)) {
            $user->forceFill([
                'password' => $password,
            ])->save();
        }

        return $user;
    }
}

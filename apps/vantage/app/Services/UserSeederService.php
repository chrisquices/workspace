<?php

namespace App\Services;

use App\Models\User;

class UserSeederService
{
    public function createIfMissing(string $name, string $email, string $password): void
    {
        User::query()
            ->insertOrIgnore([
                'name' => $name,
                'email' => $email,
                'password' => $password,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
    }
}

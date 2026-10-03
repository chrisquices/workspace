<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            [
                'username' => 'admin',
                'password' => '$2y$12$RRNRvgEu6otXgxIDUt8IGeM6yCEaNub/0UZPGBDxmoUn8HO3sC04C', // password is "password"
            ],
        ];

        foreach ($users as $user) {
            User::create([
                'username' => $user['username'],
                'password' => $user['password'],
            ]);
        }
    }
}

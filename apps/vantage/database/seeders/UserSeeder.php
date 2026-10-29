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
                'name' => 'Default User',
                'email' => 'user@gmail.com',
                'password' => '$2y$12$RRNRvgEu6otXgxIDUt8IGeM6yCEaNub/0UZPGBDxmoUn8HO3sC04C',
            ],
        ];

        foreach ($users as $user) {
            User::query()
                ->insertOrIgnore([
                    'name' => $user['name'],
                    'email' => $user['email'],
                    'password' => $user['password'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
        }
    }
}

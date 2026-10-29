<?php

namespace Database\Seeders;

use App\Services\UserSeederService;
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

        $service = app(UserSeederService::class);

        foreach ($users as $user) {
            $service->createIfMissing($user['name'], $user['email'], $user['password']);
        }
    }
}

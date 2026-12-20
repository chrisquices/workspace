<?php

namespace Database\Seeders;

use App\Services\UserService;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    public function __construct(private readonly UserService $userService) {}

    public function run(): void
    {
        $users = [
            [
                'name' => 'Default User',
                'email' => 'paragon@email.com',
                'password' => '$2y$12$yfkJjv0EMzICGCjYRby4c.NgId/5L4iVaIjv9/Qzrfx6VZdFU.FfO',
                'is_superadmin' => true,
            ],
        ];

        foreach ($users as $user) {
            $this->userService->store($user['name'], $user['email'], $user['password'], $user['is_superadmin']);
        }
    }
}

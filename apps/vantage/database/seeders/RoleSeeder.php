<?php

namespace Database\Seeders;

use App\Services\RoleService;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $roles = ['Principal', 'Teacher', 'Registrar', 'Librarian', 'Counselor'];
        $roleService = app(RoleService::class);

        foreach ($roles as $role) {
            $roleService->store($role, []);
        }
    }
}

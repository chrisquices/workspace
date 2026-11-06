<?php

namespace Database\Seeders;

use App\Services\RoleService;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function __construct(private readonly RoleService $roleService) {}

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $roles = ['Principal', 'Teacher', 'Registrar', 'Librarian', 'Counselor'];

        foreach ($roles as $role) {
            $this->roleService->store($role, []);
        }
    }
}

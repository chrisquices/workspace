<?php

namespace Database\Seeders;

use App\Services\RoleService;
use Illuminate\Database\Seeder;

class SystemRoleSeeder extends Seeder
{
    public function __construct(private readonly RoleService $roleService) {}

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            return;
        }

        $this->roleService->seedAdministrator('user@email.com');
    }
}

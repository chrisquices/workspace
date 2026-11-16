<?php

namespace Database\Seeders;

use App\Services\PermissionService;
use Illuminate\Database\Seeder;

class PermissionSeeder extends Seeder
{
    public function __construct(private readonly PermissionService $permissionService) {}

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $permissions = [
            'users' => [
                'view_users' => 'View Users',
                'create_users' => 'Create Users',
                'update_users' => 'Update Users',
                'delete_users' => 'Delete Users',
            ],
            'roles' => [
                'view_roles' => 'View Roles',
                'create_roles' => 'Create Roles',
                'update_roles' => 'Update Roles',
                'delete_roles' => 'Delete Roles',
            ],
        ];

        foreach ($permissions as $module => $names) {
            foreach ($names as $name => $label) {
                $this->permissionService->store($module, $name, $label);
            }
        }
    }
}

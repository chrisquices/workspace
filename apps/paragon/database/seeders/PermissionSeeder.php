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
            'departments' => [
                'view_departments' => 'View Departments',
                'create_departments' => 'Create Departments',
                'update_departments' => 'Update Departments',
                'delete_departments' => 'Delete Departments',
            ],
            'staff' => [
                'view_staff' => 'View Staff',
                'create_staff' => 'Create Staff',
                'update_staff' => 'Update Staff',
                'delete_staff' => 'Delete Staff',
            ],
            'zones' => [
                'view_zones' => 'View Zones',
                'manage_zones' => 'Manage Zones',
            ],
            'overworld' => [
                'view_overworld' => 'View Overworld',
                'manage_overworld' => 'Manage Overworld',
            ],
        ];

        foreach ($permissions as $module => $names) {
            foreach ($names as $name => $label) {
                $this->permissionService->store($module, $name, $label);
            }
        }
    }
}

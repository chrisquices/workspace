<?php

namespace Database\Seeders;

use App\Services\PermissionService;
use Illuminate\Database\Seeder;

class PermissionSeeder extends Seeder
{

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
            'students' => [
                'view_students' => 'View Students',
                'create_students' => 'Create Students',
                'update_students' => 'Update Students',
                'delete_students' => 'Delete Students',
            ],
            'zones' => [
                'view_zones' => 'View Zones',
                'manage_zones' => 'Manage Zones',
            ],
            'dashboard' => [
                'view_dashboard' => 'View Dashboard',
            ],
        ];

        $permissionService = app(PermissionService::class);

        foreach ($permissions as $module => $names) {
            foreach ($names as $name => $label) {
                $permissionService->store($module, $name, $label);
            }
        }
    }
}

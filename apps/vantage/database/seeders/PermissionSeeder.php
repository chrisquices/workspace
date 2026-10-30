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
            'users' => ['view_users', 'create_users', 'update_users', 'delete_users'],
            'roles' => ['view_roles', 'create_roles', 'update_roles', 'delete_roles'],
            'departments' => ['view_departments', 'create_departments', 'update_departments', 'delete_departments'],
            'staff' => ['view_staff', 'create_staff', 'update_staff', 'delete_staff'],
            'students' => ['view_students', 'create_students', 'update_students', 'delete_students'],
            'zones' => ['view_zones', 'manage_zones'],
            'dashboard' => ['view_dashboard'],
        ];

        $permissionService = app(PermissionService::class);

        foreach ($permissions as $module => $names) {
            foreach ($names as $name) {
                $permissionService->store($module, $name);
            }
        }
    }
}

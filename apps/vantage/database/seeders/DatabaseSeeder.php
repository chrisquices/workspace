<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call(PermissionSeeder::class);
        $this->call(UserSeeder::class);
        $this->call(ZoneSeeder::class);
        $this->call(ZoneShapeSeeder::class);
        $this->call(SystemRoleSeeder::class);
        $this->call(RoleSeeder::class);
        $this->call(StaffSeeder::class);
    }
}

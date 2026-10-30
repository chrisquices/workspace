<?php

namespace App\Services;

use App\Models\Permission;

class PermissionService
{
    public function store(string $module, string $name): void
    {
        Permission::query()->updateOrCreate(
            ['name' => $name],
            ['module' => $module],
        );
    }
}

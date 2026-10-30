<?php

namespace App\Services;

use App\Models\Permission;
use Illuminate\Database\Eloquent\Collection;

class PermissionService
{

    /** @return Collection<int, Permission> */
    public function getPermissions(): Collection
    {
        return Permission::query()
            ->orderBy('module')
            ->orderBy('name')
            ->get();
    }

    public function store(string $module, string $name, string $label): void
    {
        Permission::query()
            ->updateOrCreate([
                'name' => $name,
            ], [
                'module' => $module,
                'label' => $label,
            ]);
    }
}

<?php

namespace App\Services;

use App\Models\Permission;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

class PermissionService
{
    public function userHasPermission(int $userId, string $name): bool
    {
        return User::query()
            ->whereKey($userId)
            ->whereHas('roles.permissions', function ($query) use ($name): void {
                $query->where('name', $name);
            })
            ->exists();
    }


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

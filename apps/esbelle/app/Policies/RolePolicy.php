<?php

namespace App\Policies;

use App\Models\User;
use App\Services\PermissionService;

class RolePolicy
{
    public function __construct(private PermissionService $permissionService) {}

    public function viewAny(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'view_roles');
    }

    public function create(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'create_roles');
    }

    public function update(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'update_roles');
    }

    public function delete(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'delete_roles');
    }
}

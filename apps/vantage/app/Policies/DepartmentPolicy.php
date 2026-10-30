<?php

namespace App\Policies;

use App\Models\User;
use App\Services\PermissionService;

class DepartmentPolicy
{
    public function __construct(private PermissionService $permissionService) {}

    public function viewAny(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'view_departments');
    }

    public function create(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'create_departments');
    }

    public function update(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'update_departments');
    }

    public function delete(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'delete_departments');
    }
}

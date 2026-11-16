<?php

namespace App\Policies;

use App\Models\User;
use App\Services\PermissionService;

class UserPolicy
{
    public function __construct(private PermissionService $permissionService) {}

    public function viewAny(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'view_users');
    }

    public function create(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'create_users');
    }

    public function update(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'update_users');
    }

    public function delete(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'delete_users');
    }
}

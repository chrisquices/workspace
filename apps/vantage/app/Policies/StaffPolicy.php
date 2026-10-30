<?php

namespace App\Policies;

use App\Models\User;
use App\Services\PermissionService;

class StaffPolicy
{
    public function __construct(private PermissionService $permissionService) {}

    public function viewAny(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'view_staff');
    }

    public function create(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'create_staff');
    }

    public function update(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'update_staff');
    }

    public function delete(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'delete_staff');
    }
}

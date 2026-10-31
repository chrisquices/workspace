<?php

namespace App\Policies;

use App\Models\User;
use App\Services\PermissionService;

class ZonePolicy
{
    public function __construct(private PermissionService $permissionService) {}

    public function view(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'view_zones');
    }

    public function manage(User $user): bool
    {
        return $this->permissionService->userHasPermission($user->id, 'manage_zones');
    }
}

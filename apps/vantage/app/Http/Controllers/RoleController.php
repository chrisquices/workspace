<?php

namespace App\Http\Controllers;

use App\Http\Requests\Role\StoreRoleRequest;
use App\Http\Requests\Role\UpdateRoleRequest;
use App\Http\Resources\Permission\PermissionResource;
use App\Http\Resources\Role\RoleResource;
use App\Models\Role;
use App\Services\PermissionService;
use App\Services\RoleService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class RoleController extends Controller
{
    public function index(RoleService $roleService, PermissionService $permissionService): Response
    {
        Gate::authorize(ability: 'viewAny', arguments: Role::class);

        $rolesRaw = $roleService->getRoles();
        $permissionsRaw = $permissionService->getPermissions();
        $roles = RoleResource::collection(resource: $rolesRaw)->resolve();
        $permissions = PermissionResource::collection(resource: $permissionsRaw)->resolve();

        return Inertia::render(component: 'Roles/Index', props: [
            'roles' => $roles,
            'permissions' => $permissions,
        ]);
    }

    public function store(StoreRoleRequest $request, RoleService $roleService): RedirectResponse
    {
        $data = $request->validated();
        $roleService->store(name: $data['name'], permissionIds: $data['permissionIds']);

        return to_route('roles.index');
    }

    public function update(UpdateRoleRequest $request, int $id, RoleService $roleService): RedirectResponse
    {
        $data = $request->validated();
        $roleService->update(id: $id, name: $data['name'], permissionIds: $data['permissionIds']);

        return to_route('roles.index');
    }

    public function delete(int $id, RoleService $roleService): RedirectResponse
    {
        Gate::authorize(ability: 'delete', arguments: Role::class);

        $roleService->delete(id: $id);

        return to_route('roles.index');
    }
}

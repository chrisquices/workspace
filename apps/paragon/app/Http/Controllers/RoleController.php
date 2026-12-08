<?php

namespace App\Http\Controllers;

use App\Http\Requests\Roles\StoreRoleRequest;
use App\Http\Requests\Roles\UpdateRoleRequest;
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
    public function __construct(private readonly PermissionService $permissionService, private readonly RoleService $roleService) {}

    public function index(): Response
    {
        Gate::authorize(ability: 'viewAny', arguments: Role::class);

        $rolesRaw = $this->roleService->getRoles();
        $roles = RoleResource::collection(resource: $rolesRaw)->resolve();

        $permissionsRaw = $this->permissionService->getPermissions();
        $permissions = PermissionResource::collection(resource: $permissionsRaw)->resolve();

        return Inertia::render(component: 'Roles/Index', props: [
            'roles' => $roles,
            'permissions' => $permissions,
        ]);
    }

    public function store(StoreRoleRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $this->roleService->store(name: $data['name'], permissionIds: $data['permissionIds']);

        return to_route('roles.index');
    }

    public function update(UpdateRoleRequest $request, int $id): RedirectResponse
    {
        $data = $request->validated();
        $this->roleService->update(id: $id, name: $data['name'], permissionIds: $data['permissionIds']);

        return to_route('roles.index');
    }

    public function delete(int $id): RedirectResponse
    {
        Gate::authorize(ability: 'delete', arguments: Role::class);

        $this->roleService->delete(id: $id);

        return to_route('roles.index');
    }
}

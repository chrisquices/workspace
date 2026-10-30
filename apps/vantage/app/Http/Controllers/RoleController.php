<?php

namespace App\Http\Controllers;

use App\Http\Requests\Role\StoreRoleRequest;
use App\Http\Requests\Role\UpdateRoleRequest;
use App\Services\RoleService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class RoleController extends Controller
{
    public function index(RoleService $roleService): Response
    {
        $roles = $roleService->getRoles();

        return Inertia::render(component: 'Roles/Index', props: [
            'roles' => $roles,
        ]);
    }

    public function store(StoreRoleRequest $request, RoleService $roleService): RedirectResponse
    {
        $data = $request->validated();
        $roleService->store(name: $data['name']);

        return to_route('roles.index');
    }

    public function update(UpdateRoleRequest $request, int $id, RoleService $roleService): RedirectResponse
    {
        $data = $request->validated();
        $roleService->update(id: $id, name: $data['name']);

        return to_route('roles.index');
    }

    public function delete(int $id, RoleService $roleService): RedirectResponse
    {
        $roleService->delete(id: $id);

        return to_route('roles.index');
    }
}

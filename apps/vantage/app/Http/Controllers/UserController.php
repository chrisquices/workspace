<?php

namespace App\Http\Controllers;

use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Http\Resources\Role\RoleResource;
use App\Http\Resources\Staff\StaffResource;
use App\Http\Resources\User\UserResource;
use App\Models\User;
use App\Services\RoleService;
use App\Services\StaffService;
use App\Services\UserService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function __construct(private readonly RoleService $roleService, private readonly StaffService $staffService, private readonly UserService $userService) {}

    public function index(): Response
    {
        Gate::authorize(ability: 'viewAny', arguments: User::class);

        $usersRaw = $this->userService->getUsers();
        $users = UserResource::collection(resource: $usersRaw)->resolve();

        $rolesRaw = $this->roleService->getRoles();
        $roles = RoleResource::collection(resource: $rolesRaw)->resolve();

        $staffRaw = $this->staffService->getStaff();
        $staff = StaffResource::collection(resource: $staffRaw)->resolve();

        return Inertia::render(component: 'Users/Index', props: [
            'users' => $users,
            'roles' => $roles,
            'staff' => $staff,
        ]);
    }

    public function store(StoreUserRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $this->userService->createUser(name: $data['name'], email: $data['email'], password: $data['password'], roleIds: $data['roleIds'], staffUid: $data['staffUid'] ?? null);

        return to_route('users.index');
    }

    public function update(UpdateUserRequest $request, int $id): RedirectResponse
    {
        $data = $request->validated();
        $this->userService->updateUser(id: $id, name: $data['name'], email: $data['email'], roleIds: $data['roleIds'], staffUid: $data['staffUid'] ?? null);

        return to_route('users.index');
    }

    public function delete(int $id): RedirectResponse
    {
        Gate::authorize(ability: 'delete', arguments: User::class);

        $userId = Auth::id();
        if ($userId === $id) {
            throw ValidationException::withMessages(messages: [
                'id' => 'You cannot delete your own account.',
            ]);
        }
        $this->userService->deleteUser(id: $id);

        return to_route('users.index');
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\Department\StoreDepartmentRequest;
use App\Http\Requests\Department\UpdateDepartmentRequest;
use App\Http\Resources\Department\DepartmentResource;
use App\Models\Department;
use App\Services\DepartmentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class DepartmentController extends Controller
{
    public function __construct(private readonly DepartmentService $departmentService) {}

    public function index(): Response
    {
        Gate::authorize(ability: 'viewAny', arguments: Department::class);

        $departmentsRaw = $this->departmentService->getDepartments();
        $departments = DepartmentResource::collection(resource: $departmentsRaw)->resolve();

        return Inertia::render(component: 'Departments/Index', props: [
            'departments' => $departments,
        ]);
    }

    public function store(StoreDepartmentRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $this->departmentService->store(uid: (string) Str::uuid(), name: $data['name']);

        return to_route('departments.index');
    }

    public function update(UpdateDepartmentRequest $request, string $uid): RedirectResponse
    {
        $data = $request->validated();
        $this->departmentService->update(uid: $uid, name: $data['name']);

        return to_route('departments.index');
    }

    public function delete(string $uid): RedirectResponse
    {
        Gate::authorize(ability: 'delete', arguments: Department::class);

        $this->departmentService->delete(uid: $uid);

        return to_route('departments.index');
    }
}

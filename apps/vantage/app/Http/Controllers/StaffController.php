<?php

namespace App\Http\Controllers;

use App\Http\Requests\Staff\StoreStaffRequest;
use App\Http\Requests\Staff\UpdateStaffRequest;
use App\Http\Resources\Staff\StaffResource;
use App\Models\Staff;
use App\Services\StaffService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    public function __construct(private readonly StaffService $staffService) {}

    public function index(): Response
    {
        Gate::authorize(ability: 'viewAny', arguments: Staff::class);

        $staffRaw = $this->staffService->getStaff();
        $staff = StaffResource::collection(resource: $staffRaw)->resolve();

        return Inertia::render(component: 'Staff/Index', props: [
            'staff' => $staff,
        ]);
    }

    public function store(StoreStaffRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $this->staffService->store(uid: (string) Str::uuid(), name: $data['name'], lastName: $data['lastName'], status: $data['status']);

        return to_route('staff.index');
    }

    public function update(UpdateStaffRequest $request, string $uid): RedirectResponse
    {
        $data = $request->validated();
        $this->staffService->update(uid: $uid, name: $data['name'], lastName: $data['lastName'], status: $data['status']);

        return to_route('staff.index');
    }

    public function delete(string $uid): RedirectResponse
    {
        Gate::authorize(ability: 'delete', arguments: Staff::class);

        $this->staffService->delete(uid: $uid);

        return to_route('staff.index');
    }
}

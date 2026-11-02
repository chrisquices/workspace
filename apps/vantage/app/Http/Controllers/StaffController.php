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
    public function index(StaffService $staffService): Response
    {
        Gate::authorize(ability: 'viewAny', arguments: Staff::class);

        $staffRaw = $staffService->getStaff();
        $staff = StaffResource::collection(resource: $staffRaw)->resolve();

        return Inertia::render(component: 'Staff/Index', props: [
            'staff' => $staff,
        ]);
    }

    public function store(StoreStaffRequest $request, StaffService $staffService): RedirectResponse
    {
        $data = $request->validated();
        $staffService->store(uid: (string) Str::uuid(), name: $data['name'], lastName: $data['lastName'], status: $data['status']);

        return to_route('staff.index');
    }

    public function update(UpdateStaffRequest $request, string $uid, StaffService $staffService): RedirectResponse
    {
        $data = $request->validated();
        $staffService->update(uid: $uid, name: $data['name'], lastName: $data['lastName'], status: $data['status']);

        return to_route('staff.index');
    }

    public function delete(string $uid, StaffService $staffService): RedirectResponse
    {
        Gate::authorize(ability: 'delete', arguments: Staff::class);

        $staffService->delete(uid: $uid);

        return to_route('staff.index');
    }
}

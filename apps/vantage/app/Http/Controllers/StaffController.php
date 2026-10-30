<?php

namespace App\Http\Controllers;

use App\Http\Requests\Staff\StoreStaffRequest;
use App\Http\Requests\Staff\UpdateStaffRequest;
use App\Services\StaffService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    public function index(StaffService $staffService): Response
    {
        return Inertia::render(component: 'Staff/Index', props: [
            'staff' => $staffService->getStaff(),
        ]);
    }

    public function store(StoreStaffRequest $request, StaffService $staffService): RedirectResponse
    {
        $data = $request->validated();
        $staffService->store((string) Str::uuid(), $data['name'], $data['last_name'], $data['status']);

        return to_route('staff.index');
    }

    public function update(UpdateStaffRequest $request, string $uid, StaffService $staffService): RedirectResponse
    {
        $data = $request->validated();
        $staffService->update($uid, $data['name'], $data['last_name'], $data['status']);

        return to_route('staff.index');
    }

    public function delete(string $uid, StaffService $staffService): RedirectResponse
    {
        $staffService->delete($uid);

        return to_route('staff.index');
    }
}

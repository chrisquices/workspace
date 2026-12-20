<?php

namespace App\Http\Controllers;

use App\Http\Requests\Preferences\UpdatePreferenceRequest;
use App\Services\PreferenceService;
use Illuminate\Http\RedirectResponse;

class PreferenceController extends Controller
{
    public function __construct(private readonly PreferenceService $preferenceService) {}

    public function update(UpdatePreferenceRequest $request): RedirectResponse
    {
        $data = $request->databaseValues();
        $user = $request->user();
        $this->preferenceService->update(userId: $user->id, data: $data);

        return back();
    }
}

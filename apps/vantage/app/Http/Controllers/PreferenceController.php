<?php

namespace App\Http\Controllers;

use App\Http\Requests\Preference\UpdatePreferenceRequest;
use App\Http\Resources\Preference\PreferenceResource;
use App\Services\PreferenceService;
use Illuminate\Http\JsonResponse;

class PreferenceController extends Controller
{
    public function __construct(private readonly PreferenceService $preferenceService) {}

    public function update(UpdatePreferenceRequest $request): JsonResponse
    {
        $data = $request->databaseValues();
        $user = $request->user();
        $this->preferenceService->update(userId: $user->id, data: $data);

        $overworldPreferencesRaw = $this->preferenceService->getOverworldPreferences(userId: $user->id);
        $overworldPreferences = PreferenceResource::make(resource: $overworldPreferencesRaw)->resolve(request: $request);

        return response()->json(data: $overworldPreferences);
    }
}

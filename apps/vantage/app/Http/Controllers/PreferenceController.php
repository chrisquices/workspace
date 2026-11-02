<?php

namespace App\Http\Controllers;

use App\Http\Requests\Preference\UpdatePreferenceRequest;
use App\Http\Resources\Preference\PreferenceResource;
use App\Services\PreferenceService;
use Illuminate\Http\JsonResponse;

class PreferenceController extends Controller
{
    public function update(UpdatePreferenceRequest $request, PreferenceService $preferenceService): JsonResponse
    {
        $data = $request->databaseValues();
        $user = $request->user();
        $preferenceRaw = $preferenceService->update(userId: $user->id, data: $data);
        $preference = PreferenceResource::make(resource: $preferenceRaw)->resolve(request: $request);

        return response()->json(data: $preference);
    }
}

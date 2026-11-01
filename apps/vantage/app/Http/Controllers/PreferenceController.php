<?php

namespace App\Http\Controllers;

use App\Http\Requests\Preference\UpdatePreferenceRequest;
use App\Services\PreferenceService;
use Illuminate\Http\JsonResponse;

class PreferenceController extends Controller
{
    public function update(UpdatePreferenceRequest $request, PreferenceService $preferenceService): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $preferenceService->update(userId: $user->id, overworldCamera: $data['overworld_camera']);

        return response()->json(data: [
            'updated' => true,
        ]);
    }
}

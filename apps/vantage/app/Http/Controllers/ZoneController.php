<?php

namespace App\Http\Controllers;

use App\Http\Requests\Zone\StoreZoneRequest;
use App\Http\Requests\Zone\UpdateZoneRequest;
use App\Services\ZoneService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ZoneController extends Controller
{
    public function store(StoreZoneRequest $request, ZoneService $zoneService): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $zoneService->store(userId: $user->id, uid: $data['uid'], name: $data['name'], document: $data['document'], settings: $data['settings']);

        return response()->json(data: [
            'uid' => $data['uid'],
        ], status: 201);
    }

    public function update(UpdateZoneRequest $request, string $uid, ZoneService $zoneService): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $zoneService->update(userId: $user->id, uid: $uid, name: $data['name'], document: $data['document'], settings: $data['settings']);

        return response()->json(data: [
            'uid' => $uid,
        ]);
    }

    public function delete(Request $request, string $uid, ZoneService $zoneService): JsonResponse
    {
        Gate::authorize(ability: 'manage-zones');

        $user = $request->user();
        $zoneService->delete(userId: $user->id, uid: $uid);

        return response()->json(data: [
            'deleted' => true,
        ]);
    }
}

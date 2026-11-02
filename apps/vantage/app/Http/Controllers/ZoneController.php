<?php

namespace App\Http\Controllers;

use App\Http\Requests\Zone\StoreZoneRequest;
use App\Http\Requests\Zone\UpdateZoneRequest;
use App\Http\Resources\Zone\ZoneDeletionResource;
use App\Http\Resources\Zone\ZoneResource;
use App\Services\ZoneService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ZoneController extends Controller
{
    public function __construct(private readonly ZoneService $zoneService) {}

    public function store(StoreZoneRequest $request): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $this->zoneService->store(userId: $user->id, uid: $data['uid'], name: $data['name'], document: $data['document'], settings: $data['settings']);

        $zoneRaw = $this->zoneService->getZone(userId: $user->id, zoneUid: $data['uid']);
        $zone = ZoneResource::make(resource: $zoneRaw)->resolve(request: $request);

        return response()->json(data: $zone, status: 201);
    }

    public function update(UpdateZoneRequest $request, string $uid): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $this->zoneService->update(userId: $user->id, uid: $uid, name: $data['name'], document: $data['document'], settings: $data['settings']);

        $zoneRaw = $this->zoneService->getZone(userId: $user->id, zoneUid: $uid);
        $zone = ZoneResource::make(resource: $zoneRaw)->resolve(request: $request);

        return response()->json(data: $zone);
    }

    public function delete(Request $request, string $uid): JsonResponse
    {
        Gate::authorize(ability: 'manage-zones');

        $user = $request->user();
        $zoneRaw = $this->zoneService->getZone(userId: $user->id, zoneUid: $uid);
        $this->zoneService->delete(userId: $user->id, uid: $uid);
        $result = ZoneDeletionResource::make(resource: $zoneRaw)->resolve(request: $request);

        return response()->json(data: $result);
    }
}

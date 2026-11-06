<?php

namespace App\Http\Controllers;

use App\Http\Requests\ZoneShape\UpdateZoneShapeRequest;
use App\Http\Resources\ZoneShape\ZoneShapeResource;
use App\Services\ZoneShapeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class ZoneShapeController extends Controller
{
    public function __construct(private readonly ZoneShapeService $zoneShapeService) {}

    public function show(Request $request, string $zoneUid, string $shapeUid): JsonResponse
    {
        Gate::authorize(ability: 'view-zones');

        $user = $request->user();

        $zoneShapeRaw = $this->zoneShapeService->show(userId: $user->id, zoneUid: $zoneUid, shapeUid: $shapeUid);
        $zoneShape = ZoneShapeResource::make(resource: $zoneShapeRaw)->resolve(request: $request);

        return response()->json(data: $zoneShape);
    }

    public function update(UpdateZoneShapeRequest $request, string $zoneUid, string $shapeUid): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $this->zoneShapeService->update(userId: $user->id, zoneUid: $zoneUid, shapeUid: $shapeUid, description: $data['description']);

        $zoneShapeRaw = $this->zoneShapeService->show(userId: $user->id, zoneUid: $zoneUid, shapeUid: $shapeUid);
        $zoneShape = ZoneShapeResource::make(resource: $zoneShapeRaw)->resolve(request: $request);

        return response()->json(data: $zoneShape);
    }
}

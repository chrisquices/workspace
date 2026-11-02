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
    public function show(Request $request, string $zoneUid, string $shapeUid, ZoneShapeService $zoneShapeService): JsonResponse
    {
        Gate::authorize(ability: 'view-zones');

        $user = $request->user();
        $zoneShapeRaw = $zoneShapeService->show(userId: $user->id, zoneUid: $zoneUid, shapeUid: $shapeUid);
        $zoneShape = ZoneShapeResource::make(resource: $zoneShapeRaw)->resolve(request: $request);

        return response()->json(data: $zoneShape);
    }

    public function update(UpdateZoneShapeRequest $request, string $zoneUid, string $shapeUid, ZoneShapeService $zoneShapeService): JsonResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $zoneShapeRaw = $zoneShapeService->update(userId: $user->id, zoneUid: $zoneUid, shapeUid: $shapeUid, description: $data['description']);
        $zoneShape = ZoneShapeResource::make(resource: $zoneShapeRaw)->resolve(request: $request);

        return response()->json(data: $zoneShape);
    }
}

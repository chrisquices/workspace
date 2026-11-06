<?php

namespace App\Services;

use App\Models\ZoneShape;

class ZoneShapeService
{
    public function __construct(private readonly ZoneService $zoneService) {}

    public function show(int $userId, string $zoneUid, string $shapeUid): ?ZoneShape
    {
        $zoneRaw = $this->zoneService->getZone($userId, $zoneUid);

        return ZoneShape::query()
            ->where('zone_id', $zoneRaw->id)
            ->where('shape_uid', $shapeUid)
            ->first();
    }

    public function update(int $userId, string $zoneUid, string $shapeUid, ?string $description): void
    {
        $zoneRaw = $this->zoneService->getZone($userId, $zoneUid);

        ZoneShape::query()
            ->updateOrCreate([
                'zone_id' => $zoneRaw->id,
                'shape_uid' => $shapeUid,
            ], [
                'description' => $description,
            ]);
    }
}

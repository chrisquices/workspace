<?php

namespace App\Services;

use App\Models\ZoneShape;

class ZoneShapeService
{
    public function show(int $userId, string $zoneUid, string $shapeUid): ?ZoneShape
    {
        $zone = app(ZoneService::class)->getZone($userId, $zoneUid);

        return ZoneShape::query()
            ->where('zone_id', $zone->id)
            ->where('shape_uid', $shapeUid)
            ->first();
    }

    public function update(int $userId, string $zoneUid, string $shapeUid, ?string $description): ZoneShape
    {
        $zone = app(ZoneService::class)->getZone($userId, $zoneUid);

        return ZoneShape::query()
            ->updateOrCreate([
                'zone_id' => $zone->id,
                'shape_uid' => $shapeUid,
            ], [
                'description' => $description,
            ]);
    }
}

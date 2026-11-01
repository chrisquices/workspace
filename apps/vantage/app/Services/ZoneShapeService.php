<?php

namespace App\Services;

use App\Models\ZoneShape;

class ZoneShapeService
{
    public function show(int $userId, string $zoneUid, string $shapeUid): ?string
    {
        $zone = app(ZoneService::class)->getZone($userId, $zoneUid);

        return ZoneShape::query()
            ->where('zone_id', $zone->id)
            ->where('shape_uid', $shapeUid)
            ->value('description');
    }

    public function update(int $userId, string $zoneUid, string $shapeUid, ?string $description): void
    {
        $zone = app(ZoneService::class)->getZone($userId, $zoneUid);
        ZoneShape::query()
            ->updateOrCreate([
                'zone_id' => $zone->id,
                'shape_uid' => $shapeUid,
            ], [
                'description' => $description,
            ]);
    }
}

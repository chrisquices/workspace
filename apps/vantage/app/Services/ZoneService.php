<?php

namespace App\Services;

use App\Models\Zone;
use Illuminate\Database\Eloquent\Collection;

class ZoneService
{
    public function getZone(int $userId, ?string $zoneUid): ?Zone
    {
        $query = Zone::query()
            ->with('shapes:id,zone_id,shape_uid,description,created_at,updated_at')
            ->where('user_id', $userId);

        if ($zoneUid !== null) {
            return $query->where('uid', $zoneUid)->firstOrFail();
        }

        return $query->orderBy('id')->first();
    }

    /** @return Collection<int, Zone> */
    public function getZones(int $userId): Collection
    {
        return Zone::query()
            ->where('user_id', $userId)
            ->orderBy('id')
            ->get();
    }

    /** @param array<string, mixed> $document
     * @param  array<string, mixed>  $settings
     */
    public function store(int $userId, string $uid, string $name, array $document, array $settings): Zone
    {
        return Zone::query()
            ->create([
                'user_id' => $userId,
                'uid' => $uid,
                'name' => $name,
                'document' => $document,
                'settings' => $settings,
            ]);
    }

    /** @param array<string, mixed> $document
     * @param  array<string, mixed>  $settings
     */
    public function update(int $userId, string $uid, string $name, array $document, array $settings): Zone
    {
        $zone = Zone::query()
            ->where('user_id', $userId)
            ->where('uid', $uid)
            ->firstOrFail();
        $zone->update([
            'name' => $name,
            'document' => $document,
            'settings' => $settings,
        ]);

        return $zone;
    }

    public function delete(int $userId, string $uid): Zone
    {
        $zone = Zone::query()
            ->where('user_id', $userId)
            ->where('uid', $uid)
            ->firstOrFail();
        $zone->delete();

        return $zone;
    }
}

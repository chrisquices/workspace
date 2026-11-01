<?php

namespace App\Services;

use App\Models\Preference;

class PreferenceService
{
    /** @return array{x: float|int, y: float|int, zoom: float|int}|null */
    public function getOverworldCamera(int $userId): ?array
    {
        $preference = Preference::query()->where('user_id', $userId)->first();

        return $preference?->overworld_camera;
    }

    /** @param array{x: float|int, y: float|int, zoom: float|int}|null $overworldCamera */
    public function update(int $userId, ?array $overworldCamera): void
    {
        Preference::query()
            ->updateOrCreate([
                'user_id' => $userId,
            ], [
                'overworld_camera' => $overworldCamera,
            ]);
    }
}

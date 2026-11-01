<?php

namespace App\Services;

use App\Models\Preference;

class PreferenceService
{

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

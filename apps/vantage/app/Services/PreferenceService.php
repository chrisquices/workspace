<?php

namespace App\Services;

use App\Models\Preference;

class PreferenceService
{

    public function getOverworldPreferences(int $userId): ?Preference
    {
        return Preference::query()
            ->where('user_id', $userId)
            ->first();
    }

    /** @param array<string, mixed> $data */
    public function update(int $userId, array $data): Preference
    {
        return Preference::query()
            ->updateOrCreate([
                'user_id' => $userId,
            ], $data);
    }
}

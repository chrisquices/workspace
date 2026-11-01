<?php

namespace App\Services;

use App\Models\Preference;

class PreferenceService
{

    /** @return array{overworld_camera: array{x: float|int, y: float|int, zoom: float|int}|null, overworld_show_labels: bool, overworld_show_group_labels: bool, overworld_show_measurements: bool} */
    public function getOverworldPreferences(int $userId): array
    {
        $preference = Preference::query()
            ->where('user_id', $userId)
            ->first();
        $camera = $preference?->overworld_camera;
        $showLabels = $preference?->overworld_show_labels ?? true;
        $showGroupLabels = $preference?->overworld_show_group_labels ?? true;
        $showMeasurements = $preference?->overworld_show_measurements ?? true;

        return [
            'overworld_camera' => $camera,
            'overworld_show_labels' => $showLabels,
            'overworld_show_group_labels' => $showGroupLabels,
            'overworld_show_measurements' => $showMeasurements,
        ];
    }

    /** @param array<string, mixed> $data */
    public function update(int $userId, array $data): void
    {
        Preference::query()
            ->updateOrCreate([
                'user_id' => $userId,
            ], $data);
    }
}

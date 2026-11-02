<?php

namespace Database\Seeders;

use App\Services\UserService;
use App\Services\ZoneService;
use Illuminate\Database\Seeder;

class ZoneSeeder extends Seeder
{
    public function __construct(private readonly UserService $userService, private readonly ZoneService $zoneService) {}

    public function run(): void
    {
        $user = $this->userService->getUsers()->firstWhere('email', 'user@email.com');
        if ($user === null) {
            return;
        }

        $document = [
            'version' => 1,
            'background' => 'transparent',
            'shapes' => [],
            'groups' => [],
        ];
        $settings = [
            'gridSize' => 15,
            'measurement' => [
                'system' => 'metric',
                'baseUnit' => 'm',
                'unitsPerGridSpace' => 0.25,
                'display' => 'auto',
                'labels' => true,
            ],
        ];
        $zonesRaw = $this->zoneService->getZones($user->id);
        if (! $zonesRaw->contains('uid', '00000000-0000-4000-8000-000000000001')) {
            $this->zoneService->store($user->id, '00000000-0000-4000-8000-000000000001', 'Zone 1', $document, $settings);
        }
        if (! $zonesRaw->contains('uid', '00000000-0000-4000-8000-000000000002')) {
            $this->zoneService->store($user->id, '00000000-0000-4000-8000-000000000002', 'Zone 2', $document, $settings);
        }
    }
}

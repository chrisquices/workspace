<?php

namespace Database\Seeders;

use App\Services\SpaceService;
use Illuminate\Database\Seeder;

class SpaceSeeder extends Seeder
{
    public function __construct(private readonly SpaceService $spaceService) {}

    public function run(): void
    {
        $this->spaceService->seedDefaults();
    }
}

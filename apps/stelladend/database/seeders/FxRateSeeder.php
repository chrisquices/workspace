<?php

namespace Database\Seeders;

use App\Services\FxRateService;
use Illuminate\Database\Seeder;

class FxRateSeeder extends Seeder
{
    public function run(): void
    {
        $storedRates = app(FxRateService::class)->fetchLatestFxRates();

        $this->command->info("Stored {$storedRates} FX rates.");
    }
}

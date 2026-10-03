<?php

namespace App\Console\Commands;

use App\Services\FxRateService;
use Illuminate\Console\Command;
use Throwable;

class FetchLatestFxRates extends Command
{
    protected $signature = 'app:fetch-latest-fx-rates';

    protected $description = 'Fetch latest FX rates';

    public function handle(FxRateService $fxRateService): int
    {
        $this->info('Fetching latest FX rates...');

        try {
            $storedRates = $fxRateService->fetchLatestFxRates();
        } catch (Throwable $exception) {
            $message = $exception->getMessage();

            $this->error($message);

            return self::FAILURE;
        }

        $this->info("Stored {$storedRates} FX rates.");

        return self::SUCCESS;
    }
}

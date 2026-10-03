<?php

namespace App\Console\Commands;

use App\Services\MarketDateService;
use Illuminate\Console\Command;
use Throwable;

class FetchLatestMarketDate extends Command
{
    protected $signature = 'app:fetch-latest-market-date';

    protected $description = 'Fetch latest market date';

    public function handle(MarketDateService $marketDateService): int
    {
        $this->info('Fetching latest market date...');

        try {
            $marketDate = $marketDateService->synchronizeLatestMarketDate();
        } catch (Throwable $exception) {
            $message = $exception->getMessage();

            $this->error($message);

            return self::FAILURE;
        }

        if ($marketDate === null) {
            $this->info('The market is currently closed.');

            return self::SUCCESS;
        }

        $this->info("Stored market date {$marketDate}.");

        return self::SUCCESS;
    }
}

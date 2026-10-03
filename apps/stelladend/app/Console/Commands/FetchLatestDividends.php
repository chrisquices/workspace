<?php

namespace App\Console\Commands;

use App\Services\DividendService;
use Illuminate\Console\Command;
use Throwable;

class FetchLatestDividends extends Command
{
    protected $signature = 'app:fetch-latest-dividends';

    protected $description = 'Fetch latest dividends';

    public function handle(DividendService $dividendService): int
    {
        $this->info('Fetching latest dividends...');

        try {
            $result = $dividendService->synchronizeLatestDividends();
        } catch (Throwable $exception) {
            $message = $exception->getMessage();

            $this->error($message);

            return self::FAILURE;
        }

        foreach ($result['securities'] as $securityResult) {
            $ticker = $securityResult['ticker'];
            $stored = $securityResult['stored'];

            $this->info("Fetched {$ticker}. Stored {$stored} dividends.");
        }

        $storedDividends = $result['stored'];

        $this->info("Stored {$storedDividends} dividends in total.");

        return self::SUCCESS;
    }
}

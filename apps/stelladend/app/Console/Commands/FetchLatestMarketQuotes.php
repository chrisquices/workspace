<?php

namespace App\Console\Commands;

use App\Services\MarketQuoteService;
use Illuminate\Console\Command;
use Illuminate\Support\Arr;
use Throwable;
use UnexpectedValueException;

class FetchLatestMarketQuotes extends Command
{
    protected $signature = 'app:fetch-latest-market-quotes {--date=}';

    protected $description = 'Fetch latest market quotes';

    public function handle(MarketQuoteService $marketQuoteService): int
    {
        $requestedDate = $this->option('date');

        if (! is_string($requestedDate)) {
            $requestedDate = null;
        }

        $this->info('Fetching latest market quotes...');

        try {
            $result = $marketQuoteService->synchronizeLatestQuotes(requestedDate: $requestedDate);
        } catch (Throwable $exception) {
            $message = $exception->getMessage();

            $this->error($message);

            return self::FAILURE;
        }

        foreach ($result['skipped'] as $ticker) {
            if (! is_string($ticker)) {
                throw new UnexpectedValueException('Skipped market quote ticker must be a string.');
            }

            $this->warn("Skipped invalid market quote for {$ticker}.");
        }

        $updated = Arr::integer($result, 'updated');

        $this->info("Updated {$updated} market quotes.");

        return self::SUCCESS;
    }
}

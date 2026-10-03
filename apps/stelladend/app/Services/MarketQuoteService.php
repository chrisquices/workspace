<?php

namespace App\Services;

use App\Integrations\PolygonIntegration;
use App\Models\LatestMarketQuote;
use App\Models\MarketDate;
use App\Models\MarketQuote;
use App\Models\Security;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class MarketQuoteService
{
    public function __construct(private readonly PolygonIntegration $polygonIntegration) {}

    public function synchronizeLatestQuotes(?string $requestedDate = null): array
    {
        $marketDate = $this->resolveMarketDate($requestedDate);
        $marketQuotes = $this->polygonIntegration->getGroupedMarketQuotes($marketDate);
        $marketQuotesByTicker = $this->keyMarketQuotesByTicker($marketQuotes);
        $securities = Security::all();

        return DB::transaction(function () use ($marketDate, $marketQuotesByTicker, $securities): array {
            $updated = 0;
            $skipped = [];

            foreach ($securities as $security) {
                $marketQuote = $marketQuotesByTicker[$security->ticker] ?? null;

                if (! is_array($marketQuote)) {
                    continue;
                }

                if (! $this->isValidMarketQuote($marketQuote)) {
                    $skipped[] = $security->ticker;

                    continue;
                }

                $this->storeMarketQuote(security: $security, marketDate: $marketDate, marketQuote: $marketQuote);

                $updated++;
            }

            return [
                'updated' => $updated,
                'skipped' => $skipped,
            ];
        });
    }

    private function resolveMarketDate(?string $requestedDate): string
    {
        if ($requestedDate !== null && $requestedDate !== '') {
            return $requestedDate;
        }

        $latestMarketDate = MarketDate::latest('date')->first(['date']);

        if ($latestMarketDate === null) {
            throw new RuntimeException('No market date is available.');
        }

        return $latestMarketDate->date->toDateString();
    }

    private function keyMarketQuotesByTicker(array $marketQuotes): array
    {
        $marketQuotesByTicker = [];

        foreach ($marketQuotes as $marketQuote) {
            if (! is_array($marketQuote)) {
                continue;
            }

            $ticker = $marketQuote['T'] ?? null;

            if (! is_string($ticker) || $ticker === '') {
                continue;
            }

            $marketQuotesByTicker[$ticker] = $marketQuote;
        }

        return $marketQuotesByTicker;
    }

    private function isValidMarketQuote(array $marketQuote): bool
    {
        $hasRequiredValues = isset(
            $marketQuote['T'],
            $marketQuote['t'],
            $marketQuote['o'],
            $marketQuote['h'],
            $marketQuote['l'],
            $marketQuote['c'],
        );

        if (! $hasRequiredValues) {
            return false;
        }

        $hasNumericValues = is_numeric($marketQuote['o'])
            && is_numeric($marketQuote['h'])
            && is_numeric($marketQuote['l'])
            && is_numeric($marketQuote['c']);

        if (! $hasNumericValues) {
            return false;
        }

        return (float) $marketQuote['c'] > 0;
    }

    private function storeMarketQuote(Security $security, string $marketDate, array $marketQuote): void
    {
        $previousClose = MarketQuote::query()
            ->where('security_id', $security->id)
            ->where('date', '<', $marketDate)
            ->latest('date')
            ->value('close');

        $close = $marketQuote['c'];

        if (! is_numeric($close)) {
            throw new RuntimeException('Market quote close must be numeric.');
        }

        $close = (float) $close;
        $change = $this->calculateChange($previousClose, $close);

        $storedMarketQuote = MarketQuote::updateOrCreate([
            'security_id' => $security->id,
            'date' => $marketDate,
        ], [
            'open' => $marketQuote['o'],
            'high' => $marketQuote['h'],
            'low' => $marketQuote['l'],
            'close' => $close,
            'volume' => $marketQuote['v'] ?? null,
            'trades' => $marketQuote['n'] ?? null,
            'change_in_dollar' => $change['dollar'],
            'change_in_percentage' => $change['percentage'],
            'source' => 'polygon',
        ]);

        LatestMarketQuote::updateOrCreate([
            'security_id' => $security->id,
        ], [
            'open' => $storedMarketQuote->open,
            'high' => $storedMarketQuote->high,
            'low' => $storedMarketQuote->low,
            'close' => $storedMarketQuote->close,
            'volume' => $storedMarketQuote->volume,
            'trades' => $storedMarketQuote->trades,
            'change_in_dollar' => $storedMarketQuote->change_in_dollar,
            'change_in_percentage' => $storedMarketQuote->change_in_percentage,
            'date' => $storedMarketQuote->date,
        ]);
    }

    private function calculateChange(mixed $previousClose, float $close): array
    {
        $changeInDollar = null;
        $changeInPercentage = null;

        if (is_numeric($previousClose) && (float) $previousClose !== 0.0) {
            $previousClose = (float) $previousClose;
            $changeInDollar = $close - $previousClose;
            $changeInPercentage = ($changeInDollar / $previousClose) * 100;
        }

        return [
            'dollar' => $changeInDollar,
            'percentage' => $changeInPercentage,
        ];
    }
}

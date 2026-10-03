<?php

namespace Database\Seeders;

use App\Integrations\PolygonIntegration;
use App\Models\MarketQuote;
use App\Models\Security;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class MarketQuoteSeeder extends Seeder
{
    public function run(): void
    {
        $polygonIntegration = app(PolygonIntegration::class);
        $tickers = ['SCHD', 'JEPI', 'JAAA'];
        $securities = Security::query()
            ->whereIn('ticker', $tickers)
            ->get()
            ->keyBy('ticker');

        foreach ($tickers as $ticker) {
            $security = $securities[$ticker] ?? null;

            if ($security === null) {
                continue;
            }

            $marketQuote = $polygonIntegration->getPreviousMarketQuote($ticker);
            $timestamp = $marketQuote['t'] ?? null;

            if (! is_numeric($timestamp)) {
                continue;
            }

            $date = Carbon::createFromTimestampMs($timestamp)->toDateString();

            MarketQuote::updateOrCreate([
                'security_id' => $security->id,
                'date' => $date,
            ], [
                'open' => $marketQuote['o'] ?? null,
                'high' => $marketQuote['h'] ?? null,
                'low' => $marketQuote['l'] ?? null,
                'close' => $marketQuote['c'] ?? null,
                'volume' => $marketQuote['v'] ?? null,
                'source' => 'massive',
            ]);
        }
    }
}

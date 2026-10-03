<?php

namespace Database\Seeders;

use App\Models\LatestMarketQuote;
use App\Models\MarketQuote;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Database\Seeder;

class LatestMarketQuoteSeeder extends Seeder
{
    public function run(): void
    {
        $latestMarketQuoteDates = MarketQuote::query()
            ->select('security_id')
            ->selectRaw('MAX(date) as date')
            ->groupBy('security_id');

        $marketQuotes = MarketQuote::query()
            ->joinSub($latestMarketQuoteDates, 'latest_market_quote_dates', function (JoinClause $join): void {
                $join
                    ->on('market_quotes.security_id', '=', 'latest_market_quote_dates.security_id')
                    ->on('market_quotes.date', '=', 'latest_market_quote_dates.date');
            }, )
            ->select('market_quotes.*')
            ->get();

        $marketQuotes->each(function (MarketQuote $marketQuote): void {
            $securityId = $marketQuote->security_id;
            $open = $marketQuote->open;
            $high = $marketQuote->high;
            $low = $marketQuote->low;
            $close = $marketQuote->close;
            $volume = $marketQuote->volume;
            $trades = $marketQuote->trades;
            $changeInDollar = $marketQuote->change_in_dollar;
            $changeInPercentage = $marketQuote->change_in_percentage;
            $date = $marketQuote->date;

            LatestMarketQuote::updateOrCreate([
                'security_id' => $securityId,
            ], [
                'open' => $open,
                'high' => $high,
                'low' => $low,
                'close' => $close,
                'volume' => $volume,
                'trades' => $trades,
                'change_in_dollar' => $changeInDollar,
                'change_in_percentage' => $changeInPercentage,
                'date' => $date,
            ]);
        });
    }
}

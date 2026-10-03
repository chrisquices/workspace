<?php

namespace App\Services;

use App\Integrations\PolygonIntegration;
use App\Models\FxRate;
use App\Models\MarketDate;

class FxRateService
{
    public function __construct(private readonly PolygonIntegration $polygonIntegration) {}

    public function fetchLatestFxRates(): int
    {
        $currencies = array_fill_keys(array_keys(config('currencies')), true);

        $dates = MarketDate::query()
            ->latest('date')
            ->take(5)
            ->pluck('date');

        $storedRates = 0;

        foreach ($dates as $date) {
            $marketDate = $date->toDateString();
            $fxRates = $this->polygonIntegration->getGroupedFxRates($marketDate);

            foreach ($fxRates as $fxRate) {
                if (! is_array($fxRate) || ! isset($fxRate['T'], $fxRate['vw']) || ! is_string($fxRate['T']) || ! $fxRate['vw']) {
                    continue;
                }

                $pair = str_replace('C:', '', $fxRate['T']);
                $fromCode = substr($pair, 0, 3);
                $toCode = substr($pair, 3, 3);

                if ($fromCode !== 'USD') {
                    continue;
                }

                if (! isset($currencies[$toCode])) {
                    continue;
                }

                $rate = $fxRate['vw'];

                FxRate::updateOrCreate([
                    'from_currency_code' => $fromCode,
                    'to_currency_code' => $toCode,
                    'date' => $marketDate,
                ], [
                    'rate' => $rate,
                ]);

                $storedRates++;
            }
        }

        return $storedRates;
    }
}

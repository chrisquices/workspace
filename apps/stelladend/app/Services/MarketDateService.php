<?php

namespace App\Services;

use App\Integrations\PolygonIntegration;
use App\Models\MarketDate;
use Carbon\Carbon;
use RuntimeException;

class MarketDateService
{
    public function __construct(private readonly PolygonIntegration $polygonIntegration) {}

    public function synchronizeLatestMarketDate(): ?string
    {
        $marketStatus = $this->polygonIntegration->getCurrentMarketStatus();
        $marketState = $marketStatus['market'] ?? null;

        $isMarketOpen = in_array($marketState, ['open', 'extended-hours'], true);

        if (! $isMarketOpen) {
            return null;
        }

        $serverTime = $marketStatus['serverTime'] ?? null;

        if (! is_string($serverTime) || $serverTime === '') {
            throw new RuntimeException('Polygon did not return a valid market server time.');
        }

        $marketDate = Carbon::parse($serverTime)->toDateString();

        MarketDate::firstOrCreate([
            'date' => $marketDate,
        ]);

        return $marketDate;
    }
}

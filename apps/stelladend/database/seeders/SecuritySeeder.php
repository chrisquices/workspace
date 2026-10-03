<?php

namespace Database\Seeders;

use App\Helpers\ColorHelper;
use App\Integrations\PolygonIntegration;
use App\Models\Exchange;
use App\Models\Security;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class SecuritySeeder extends Seeder
{
    public function run(): void
    {
        $polygonIntegration = app(PolygonIntegration::class);
        $tickers = ['SCHD', 'JEPI', 'JAAA'];

        foreach ($tickers as $ticker) {
            $securities = $polygonIntegration->getAllTickers(ticker: $ticker, market: 'stocks', active: true, limit: 1, sort: 'ticker');
            $security = $securities[0] ?? null;

            if ($security === null) {
                continue;
            }

            $primaryExchange = $security['primary_exchange'] ?? null;
            $exchangeId = Exchange::query()
                ->where('mic', $primaryExchange)
                ->first()?->id;
            $securityTicker = $security['ticker'];
            $securityName = $security['name'];
            $securityType = $security['type'] ?? null;
            $securityMarket = $security['market'] ?? null;
            $isActive = $security['active'];

            $securityModel = Security::firstOrNew([
                'ticker' => $securityTicker,
            ]);

            if (! $securityModel->exists) {
                $securityModel->uid = Str::uuid();
            }

            $securityModel->exchange_id = $exchangeId;
            $securityModel->name = $securityName;
            $securityModel->description = null;
            $securityModel->type = $securityType;
            $securityModel->market = $securityMarket;
            $securityModel->color = ColorHelper::generateRandomBrightColor();
            $securityModel->is_active = $isActive;
            $securityModel->save();
        }
    }
}

<?php

namespace Database\Seeders;

use App\Integrations\PolygonIntegration;
use App\Models\Exchange;
use Illuminate\Database\Seeder;

class ExchangeSeeder extends Seeder
{
    public function run(): void
    {
        $polygonIntegration = app(PolygonIntegration::class);
        $exchanges = $polygonIntegration->getExchanges(assetClass: 'stocks', locale: 'us');

        foreach ($exchanges as $exchange) {
            if (! is_array($exchange)) {
                continue;
            }

            $mic = $exchange['mic'] ?? null;
            $name = $exchange['name'] ?? null;

            if (! is_string($mic) || $mic === '' || ! is_string($name)) {
                continue;
            }

            Exchange::insert([
                'name' => $name,
                'mic' => $mic,
            ]);
        }
    }
}

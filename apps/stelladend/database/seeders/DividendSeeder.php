<?php

namespace Database\Seeders;

use App\Models\Dividend;
use App\Models\PortfolioHolding;
use App\Models\Security;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;

class DividendSeeder extends Seeder
{
    public function run(): void
    {
        $apiKey = Config::string('polygon.api_key');

        $securityIds = PortfolioHolding::query()->pluck('security_id')->all();
        $securities = Security::find($securityIds);

        foreach ($securities as $security) {

            $url = "https://api.polygon.io/v3/reference/dividends?ticker=$security->ticker&order=asc&limit=1000&sort=ex_dividend_date&apiKey={$apiKey}";
            $response = Http::get($url);
            $dividends = $response->json('results', []);

            if (! is_array($dividends)) {
                $dividends = [];
            }

            foreach ($dividends as $dividend) {
                if (! is_array($dividend)) {
                    continue;
                }

                Dividend::insert([
                    'security_id' => $security->id,
                    'ex_dividend_date' => $dividend['ex_dividend_date'] ?? null,
                    'declaration_date' => $dividend['declaration_date'] ?? null,
                    'record_date' => $dividend['record_date'] ?? null,
                    'payment_date' => $dividend['pay_date'] ?? null,
                    'amount' => $dividend['cash_amount'] ?? null,
                    'currency' => $dividend['currency'] ?? null,
                ]);
            }

            // Set dividend payout frequency
            $dividendPayoutFrequency = data_get(collect($dividends)->last(), 'frequency');

            if (is_int($dividendPayoutFrequency)) {
                $security->dividend_payout_frequency = $dividendPayoutFrequency;
                $security->save();
            }

            sleep(15);
        }
    }
}

<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call(UserSeeder::class);
        $this->call(PreferenceSeeder::class);

        $this->call(ExchangeSeeder::class);
        $this->call(SecuritySeeder::class);
        $this->call(MarketQuoteSeeder::class);
        $this->call(LatestMarketQuoteSeeder::class);
        $this->call(MarketDateSeeder::class);
        $this->call(FxRateSeeder::class);

        $this->call(PortfolioSeeder::class);

        // /
        // /
        // /
        // /
        // /
        // /
        // /
        // /
        // /
        //

        //                $this->call(TransactionSeeder::class);
        //
        //                $this->call(DividendSeeder::class);
        //                $this->call(DividendReceivedSeeder::class);
        // //
        //                $this->call(CashMovementSeeder::class);
    }
}

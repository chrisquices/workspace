<?php

namespace App\Helpers;

class PortfolioHoldingHelper
{
    public static function sort(iterable $portfolioHoldings, string $sortBy, string $sortDirection): array
    {
        $sortColumns = [
            'percentageOfPortfolio' => 'percentage_of_portfolio',
            'security.ticker' => 'security.ticker',
            'currentSharesOwned' => 'current_shares_owned',
            'currentMarketValue' => 'current_market_value',
            'currentDividendYield' => 'current_dividend_yield',
            'currentMonthlyIncome' => 'current_monthly_income',
            'currentAnnualIncome' => 'current_annual_income',
        ];

        $sortColumn = $sortColumns[$sortBy] ?? 'security.ticker';
        $portfolioHoldings = collect($portfolioHoldings);

        if ($sortDirection === 'desc') {
            return $portfolioHoldings->sortByDesc($sortColumn)->values()->all();
        }

        return $portfolioHoldings->sortBy($sortColumn)->values()->all();
    }
}

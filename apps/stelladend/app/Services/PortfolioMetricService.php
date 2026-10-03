<?php

namespace App\Services;

use App\Models\PortfolioMetric;

class PortfolioMetricService
{
    public function __construct(private readonly PortfolioService $portfolioService, private readonly CurrencyService $currencyService) {}

    public function getPortfolioMetrics(int $userId, string $portfolioUid): array
    {
        $portfolio = $this->portfolioService->getPortfolio(userId: $userId, portfolioUid: $portfolioUid);

        $portfolioMetric = PortfolioMetric::query()
            ->select('current_cash_available', 'current_market_value', 'current_total_value', 'current_gain_loss_in_dollar', 'current_gain_loss_in_percentage', 'current_holdings_count', 'current_dividend_yield', 'current_monthly_income', 'current_annual_income')
            ->where('portfolio_id', $portfolio->id)
            ->firstOrFail();

        $currentCashAvailable = (float) $portfolioMetric->current_cash_available;
        $currentMarketValue = (float) $portfolioMetric->current_market_value;
        $currentTotalValue = (float) $portfolioMetric->current_total_value;
        $currentGainLossInDollar = (float) $portfolioMetric->current_gain_loss_in_dollar;
        $currentGainLossInPercentage = (float) $portfolioMetric->current_gain_loss_in_percentage;
        $currentHoldingsCount = (int) $portfolioMetric->current_holdings_count;
        $currentDividendYield = (float) $portfolioMetric->current_dividend_yield;
        $currentMonthlyIncome = (float) $portfolioMetric->current_monthly_income;
        $currentAnnualIncome = (float) $portfolioMetric->current_annual_income;
        $secondaryCurrency = null;

        $data = [
            'current_cash_available' => $currentCashAvailable,
            'current_market_value' => $currentMarketValue,
            'current_total_value' => $currentTotalValue,
            'current_gain_loss_in_dollar' => $currentGainLossInDollar,
            'current_gain_loss_in_percentage' => $currentGainLossInPercentage,
            'current_holdings_count' => $currentHoldingsCount,
            'current_dividend_yield' => $currentDividendYield,
            'current_monthly_income' => $currentMonthlyIncome,
            'current_annual_income' => $currentAnnualIncome,
            'secondary_currency' => $secondaryCurrency,
        ];

        // Secondary Currency
        $secondaryCurrency = $this->currencyService->getSecondaryCurrency($userId);

        if ($secondaryCurrency) {
            $currency = $secondaryCurrency['currency'];
            $currentCashAvailable = $currentCashAvailable * $secondaryCurrency['multiplier'];
            $currentMarketValue = $currentMarketValue * $secondaryCurrency['multiplier'];
            $currentTotalValue = $currentTotalValue * $secondaryCurrency['multiplier'];
            $currentGainLossInDollar = $currentGainLossInDollar * $secondaryCurrency['multiplier'];
            $currentMonthlyIncome = $currentMonthlyIncome * $secondaryCurrency['multiplier'];
            $currentAnnualIncome = $currentAnnualIncome * $secondaryCurrency['multiplier'];

            $data['secondary_currency'] = [
                'currency' => $currency,
                'current_cash_available' => $currentCashAvailable,
                'current_market_value' => $currentMarketValue,
                'current_total_value' => $currentTotalValue,
                'current_gain_loss_in_dollar' => $currentGainLossInDollar,
                'current_monthly_income' => $currentMonthlyIncome,
                'current_annual_income' => $currentAnnualIncome,
            ];
        }

        return $data;
    }
}

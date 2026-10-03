<?php

namespace App\Http\Resources;

use App\Helpers\NumberHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

class PortfolioMetricResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $portfolioMetric = $this->resource;

        // Current Cash Available
        $currentCashAvailable = $this->when(Arr::exists($portfolioMetric, 'current_cash_available'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_cash_available'] !== null ? Arr::float($portfolioMetric, 'current_cash_available') : null;
        });
        $currentCashAvailableFormatted = $this->when(Arr::exists($portfolioMetric, 'current_cash_available'), function () use ($currentCashAvailable) {
            return $currentCashAvailable !== null ? NumberHelper::formatNumberToCurrency($currentCashAvailable) : null;
        });

        // Current Market Value
        $currentMarketValue = $this->when(Arr::exists($portfolioMetric, 'current_market_value'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_market_value'] !== null ? Arr::float($portfolioMetric, 'current_market_value') : null;
        });
        $currentMarketValueFormatted = $this->when(Arr::exists($portfolioMetric, 'current_market_value'), function () use ($currentMarketValue) {
            return $currentMarketValue !== null ? NumberHelper::formatNumberToCurrency($currentMarketValue) : null;
        });

        // Current Total Value
        $currentTotalValue = $this->when(Arr::exists($portfolioMetric, 'current_total_value'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_total_value'] !== null ? Arr::float($portfolioMetric, 'current_total_value') : null;
        });
        $currentTotalValueFormatted = $this->when(Arr::exists($portfolioMetric, 'current_total_value'), function () use ($currentTotalValue) {
            return $currentTotalValue !== null ? NumberHelper::formatNumberToCurrency($currentTotalValue) : null;
        });

        // Current Gain Loss in Dollar
        $currentGainLossInDollar = $this->when(Arr::exists($portfolioMetric, 'current_gain_loss_in_dollar'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_gain_loss_in_dollar'] !== null ? Arr::float($portfolioMetric, 'current_gain_loss_in_dollar') : null;
        });
        $currentGainLossInDollarFormatted = $this->when(Arr::exists($portfolioMetric, 'current_gain_loss_in_dollar'), function () use ($currentGainLossInDollar) {
            return $currentGainLossInDollar !== null ? NumberHelper::formatNumberToCurrency($currentGainLossInDollar) : null;
        });

        // Current Gain Loss in Percentage
        $currentGainLossInPercentage = $this->when(Arr::exists($portfolioMetric, 'current_gain_loss_in_percentage'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_gain_loss_in_percentage'] !== null ? Arr::float($portfolioMetric, 'current_gain_loss_in_percentage') : null;
        });
        $currentGainLossInPercentageFormatted = $this->when(Arr::exists($portfolioMetric, 'current_gain_loss_in_percentage'), function () use ($currentGainLossInPercentage) {
            return $currentGainLossInPercentage !== null ? NumberHelper::formatNumberToPercentage($currentGainLossInPercentage) : null;
        });

        // Current Holdings Count
        $currentHoldingsCount = $this->when(Arr::exists($portfolioMetric, 'current_holdings_count'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_holdings_count'] !== null ? Arr::integer($portfolioMetric, 'current_holdings_count') : null;
        });
        $currentHoldingsCountFormatted = $this->when(Arr::exists($portfolioMetric, 'current_holdings_count'), function () use ($currentHoldingsCount) {
            return $currentHoldingsCount !== null ? NumberHelper::formatNumberWithSeparators($currentHoldingsCount) : null;
        });

        // Current Dividend Yield
        $currentDividendYield = $this->when(Arr::exists($portfolioMetric, 'current_dividend_yield'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_dividend_yield'] !== null ? Arr::float($portfolioMetric, 'current_dividend_yield') : null;
        });
        $currentDividendYieldFormatted = $this->when(Arr::exists($portfolioMetric, 'current_dividend_yield'), function () use ($currentDividendYield) {
            return $currentDividendYield !== null ? NumberHelper::formatNumberToPercentage($currentDividendYield) : null;
        });

        // Current Monthly Income
        $currentMonthlyIncome = $this->when(Arr::exists($portfolioMetric, 'current_monthly_income'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_monthly_income'] !== null ? Arr::float($portfolioMetric, 'current_monthly_income') : null;
        });
        $currentMonthlyIncomeFormatted = $this->when(Arr::exists($portfolioMetric, 'current_monthly_income'), function () use ($currentMonthlyIncome) {
            return $currentMonthlyIncome !== null ? NumberHelper::formatNumberToCurrency($currentMonthlyIncome) : null;
        });

        // Current Annual Income
        $currentAnnualIncome = $this->when(Arr::exists($portfolioMetric, 'current_annual_income'), function () use ($portfolioMetric) {
            return $portfolioMetric['current_annual_income'] !== null ? Arr::float($portfolioMetric, 'current_annual_income') : null;
        });
        $currentAnnualIncomeFormatted = $this->when(Arr::exists($portfolioMetric, 'current_annual_income'), function () use ($currentAnnualIncome) {
            return $currentAnnualIncome !== null ? NumberHelper::formatNumberToCurrency($currentAnnualIncome) : null;
        });

        // Secondary Currency
        $secondaryCurrency = null;
        $secondaryCurrencyData = $portfolioMetric['secondary_currency'] ?? null;

        if (is_array($secondaryCurrencyData)) {

            // Code
            $secondaryCurrencyCode = $secondaryCurrencyData['currency']['code'] ?? null;

            // Current Cash Available
            $secondaryCurrentCashAvailable = $this->when(Arr::exists($secondaryCurrencyData, 'current_cash_available'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_cash_available'] !== null ? Arr::float($secondaryCurrencyData, 'current_cash_available') : null;
            });
            $secondaryCurrentCashAvailableFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_cash_available') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentCashAvailable, $secondaryCurrencyCode) {
                return $secondaryCurrentCashAvailable !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentCashAvailable, $secondaryCurrencyCode) : null;
            });

            // Current Market Value
            $secondaryCurrentMarketValue = $this->when(Arr::exists($secondaryCurrencyData, 'current_market_value'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_market_value'] !== null ? Arr::float($secondaryCurrencyData, 'current_market_value') : null;
            });
            $secondaryCurrentMarketValueFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_market_value') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentMarketValue, $secondaryCurrencyCode) {
                return $secondaryCurrentMarketValue !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentMarketValue, $secondaryCurrencyCode) : null;
            });

            // Current Total Value
            $secondaryCurrentTotalValue = $this->when(Arr::exists($secondaryCurrencyData, 'current_total_value'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_total_value'] !== null ? Arr::float($secondaryCurrencyData, 'current_total_value') : null;
            });
            $secondaryCurrentTotalValueFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_total_value') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentTotalValue, $secondaryCurrencyCode) {
                return $secondaryCurrentTotalValue !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentTotalValue, $secondaryCurrencyCode) : null;
            });

            // Current Gain Loss in Dollar
            $secondaryCurrentGainLossInDollar = $this->when(Arr::exists($secondaryCurrencyData, 'current_gain_loss_in_dollar'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_gain_loss_in_dollar'] !== null ? Arr::float($secondaryCurrencyData, 'current_gain_loss_in_dollar') : null;
            });
            $secondaryCurrentGainLossInDollarFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_gain_loss_in_dollar') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentGainLossInDollar, $secondaryCurrencyCode) {
                return $secondaryCurrentGainLossInDollar !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentGainLossInDollar, $secondaryCurrencyCode) : null;
            });

            // Current Monthly Income
            $secondaryCurrentMonthlyIncome = $this->when(Arr::exists($secondaryCurrencyData, 'current_monthly_income'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_monthly_income'] !== null ? Arr::float($secondaryCurrencyData, 'current_monthly_income') : null;
            });
            $secondaryCurrentMonthlyIncomeFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_monthly_income') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentMonthlyIncome, $secondaryCurrencyCode) {
                return $secondaryCurrentMonthlyIncome !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentMonthlyIncome, $secondaryCurrencyCode) : null;
            });

            // Current Annual Income
            $secondaryCurrentAnnualIncome = $this->when(Arr::exists($secondaryCurrencyData, 'current_annual_income'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_annual_income'] !== null ? Arr::float($secondaryCurrencyData, 'current_annual_income') : null;
            });
            $secondaryCurrentAnnualIncomeFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_annual_income') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentAnnualIncome, $secondaryCurrencyCode) {
                return $secondaryCurrentAnnualIncome !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentAnnualIncome, $secondaryCurrencyCode) : null;
            });

            $secondaryCurrency = [

                // Current Cash Available
                'currentCashAvailable' => $secondaryCurrentCashAvailable,
                'currentCashAvailableFormatted' => $secondaryCurrentCashAvailableFormatted,

                // Current Market Value
                'currentMarketValue' => $secondaryCurrentMarketValue,
                'currentMarketValueFormatted' => $secondaryCurrentMarketValueFormatted,

                // Current Total Value
                'currentTotalValue' => $secondaryCurrentTotalValue,
                'currentTotalValueFormatted' => $secondaryCurrentTotalValueFormatted,

                // Current Gain Loss in Dollar
                'currentGainLossInDollar' => $secondaryCurrentGainLossInDollar,
                'currentGainLossInDollarFormatted' => $secondaryCurrentGainLossInDollarFormatted,

                // Current Monthly Income
                'currentMonthlyIncome' => $secondaryCurrentMonthlyIncome,
                'currentMonthlyIncomeFormatted' => $secondaryCurrentMonthlyIncomeFormatted,

                // Current Annual Income
                'currentAnnualIncome' => $secondaryCurrentAnnualIncome,
                'currentAnnualIncomeFormatted' => $secondaryCurrentAnnualIncomeFormatted,
            ];
        }

        return [

            // Current Cash Available
            'currentCashAvailable' => $currentCashAvailable,
            'currentCashAvailableFormatted' => $currentCashAvailableFormatted,

            // Current Market Value
            'currentMarketValue' => $currentMarketValue,
            'currentMarketValueFormatted' => $currentMarketValueFormatted,

            // Current Total Value
            'currentTotalValue' => $currentTotalValue,
            'currentTotalValueFormatted' => $currentTotalValueFormatted,

            // Current Gain Loss in Dollar
            'currentGainLossInDollar' => $currentGainLossInDollar,
            'currentGainLossInDollarFormatted' => $currentGainLossInDollarFormatted,

            // Current Gain Loss in Percentage
            'currentGainLossInPercentage' => $currentGainLossInPercentage,
            'currentGainLossInPercentageFormatted' => $currentGainLossInPercentageFormatted,

            // Current Holdings Count
            'currentHoldingsCount' => $currentHoldingsCount,
            'currentHoldingsCountFormatted' => $currentHoldingsCountFormatted,

            // Current Dividend Yield
            'currentDividendYield' => $currentDividendYield,
            'currentDividendYieldFormatted' => $currentDividendYieldFormatted,

            // Current Monthly Income
            'currentMonthlyIncome' => $currentMonthlyIncome,
            'currentMonthlyIncomeFormatted' => $currentMonthlyIncomeFormatted,

            // Current Annual Income
            'currentAnnualIncome' => $currentAnnualIncome,
            'currentAnnualIncomeFormatted' => $currentAnnualIncomeFormatted,

            // Secondary Currency
            'secondaryCurrency' => $secondaryCurrency,
        ];
    }
}

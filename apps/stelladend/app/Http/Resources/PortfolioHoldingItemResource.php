<?php

namespace App\Http\Resources;

use App\Helpers\NumberHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

class PortfolioHoldingItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $holding = $this->resource;

        // UID
        $uid = $this->when(Arr::exists($holding, 'uid'), $holding['uid'] ?? null);

        // Current Shares Owned
        $currentSharesOwned = $this->when(Arr::exists($holding, 'current_shares_owned'), function () use ($holding) {
            return $holding['current_shares_owned'] !== null ? Arr::float($holding, 'current_shares_owned') : null;
        });
        $currentSharesOwnedFormatted = $this->when(Arr::exists($holding, 'current_shares_owned'), function () use ($currentSharesOwned) {
            return $currentSharesOwned !== null ? NumberHelper::formatNumberWithSeparators($currentSharesOwned) : null;
        });

        // Current Average Price
        $currentAveragePrice = $this->when(Arr::exists($holding, 'current_average_price'), function () use ($holding) {
            return $holding['current_average_price'] !== null ? Arr::float($holding, 'current_average_price') : null;
        });
        $currentAveragePriceFormatted = $this->when(Arr::exists($holding, 'current_average_price'), function () use ($currentAveragePrice) {
            return $currentAveragePrice !== null ? NumberHelper::formatNumberToCurrency($currentAveragePrice) : null;
        });

        // Current Cost Basis
        $currentCostBasis = $this->when(Arr::exists($holding, 'current_cost_basis'), function () use ($holding) {
            return $holding['current_cost_basis'] !== null ? Arr::float($holding, 'current_cost_basis') : null;
        });
        $currentCostBasisFormatted = $this->when(Arr::exists($holding, 'current_cost_basis'), function () use ($currentCostBasis) {
            return $currentCostBasis !== null ? NumberHelper::formatNumberToCurrency($currentCostBasis) : null;
        });

        // Current Market Value
        $currentMarketValue = $this->when(Arr::exists($holding, 'current_market_value'), function () use ($holding) {
            return $holding['current_market_value'] !== null ? Arr::float($holding, 'current_market_value') : null;
        });
        $currentMarketValueFormatted = $this->when(Arr::exists($holding, 'current_market_value'), function () use ($currentMarketValue) {
            return $currentMarketValue !== null ? NumberHelper::formatNumberToCurrency($currentMarketValue) : null;
        });

        // Current Dividend Yield
        $currentDividendYield = $this->when(Arr::exists($holding, 'current_dividend_yield'), function () use ($holding) {
            return $holding['current_dividend_yield'] !== null ? Arr::float($holding, 'current_dividend_yield') : null;
        });
        $currentDividendYieldFormatted = $this->when(Arr::exists($holding, 'current_dividend_yield'), function () use ($currentDividendYield) {
            return $currentDividendYield !== null ? NumberHelper::formatNumberToPercentage($currentDividendYield) : null;
        });

        // Current Monthly Income
        $currentMonthlyIncome = $this->when(Arr::exists($holding, 'current_monthly_income'), function () use ($holding) {
            return $holding['current_monthly_income'] !== null ? Arr::float($holding, 'current_monthly_income') : null;
        });
        $currentMonthlyIncomeFormatted = $this->when(Arr::exists($holding, 'current_monthly_income'), function () use ($currentMonthlyIncome) {
            return $currentMonthlyIncome !== null ? NumberHelper::formatNumberToCurrency($currentMonthlyIncome) : null;
        });

        // Current Annual Income
        $currentAnnualIncome = $this->when(Arr::exists($holding, 'current_annual_income'), function () use ($holding) {
            return $holding['current_annual_income'] !== null ? Arr::float($holding, 'current_annual_income') : null;
        });
        $currentAnnualIncomeFormatted = $this->when(Arr::exists($holding, 'current_annual_income'), function () use ($currentAnnualIncome) {
            return $currentAnnualIncome !== null ? NumberHelper::formatNumberToCurrency($currentAnnualIncome) : null;
        });

        // Current Yield on Cost
        $currentYieldOnCost = $this->when(Arr::exists($holding, 'current_yield_on_cost'), function () use ($holding) {
            return $holding['current_yield_on_cost'] !== null ? Arr::float($holding, 'current_yield_on_cost') : null;
        });
        $currentYieldOnCostFormatted = $this->when(Arr::exists($holding, 'current_yield_on_cost'), function () use ($currentYieldOnCost) {
            return $currentYieldOnCost !== null ? NumberHelper::formatNumberToPercentage($currentYieldOnCost, 2) : null;
        });

        // Percentage of Portfolio
        $percentageOfPortfolio = $this->when(Arr::exists($holding, 'percentage_of_portfolio'), function () use ($holding) {
            return $holding['percentage_of_portfolio'] !== null ? Arr::float($holding, 'percentage_of_portfolio') : null;
        });
        $percentageOfPortfolioFormatted = $this->when(Arr::exists($holding, 'percentage_of_portfolio'), function () use ($percentageOfPortfolio) {
            return $percentageOfPortfolio !== null ? NumberHelper::formatNumberToPercentage($percentageOfPortfolio, 0) : null;
        });

        // Security
        $security = $this->when(Arr::exists($holding, 'security'), function () use ($holding) {
            return $holding['security'] !== null ? SecurityResource::make($holding['security']) : null;
        });

        // Secondary Currency
        $secondaryCurrency = null;
        $secondaryCurrencyData = $holding['secondary_currency'] ?? null;

        if (is_array($secondaryCurrencyData)) {

            // Code
            $secondaryCurrencyCode = $secondaryCurrencyData['currency']['code'] ?? null;

            // Current Average Price
            $secondaryCurrentAveragePrice = $this->when(Arr::exists($secondaryCurrencyData, 'current_average_price'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_average_price'] !== null ? Arr::float($secondaryCurrencyData, 'current_average_price') : null;
            });
            $secondaryCurrentAveragePriceFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_average_price') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentAveragePrice, $secondaryCurrencyCode) {
                return $secondaryCurrentAveragePrice !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentAveragePrice, $secondaryCurrencyCode) : null;
            });

            // Current Cost Basis
            $secondaryCurrentCostBasis = $this->when(Arr::exists($secondaryCurrencyData, 'current_cost_basis'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_cost_basis'] !== null ? Arr::float($secondaryCurrencyData, 'current_cost_basis') : null;
            });
            $secondaryCurrentCostBasisFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_cost_basis') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentCostBasis, $secondaryCurrencyCode) {
                return $secondaryCurrentCostBasis !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentCostBasis, $secondaryCurrencyCode) : null;
            });

            // Current Market Value
            $secondaryCurrentMarketValue = $this->when(Arr::exists($secondaryCurrencyData, 'current_market_value'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['current_market_value'] !== null ? Arr::float($secondaryCurrencyData, 'current_market_value') : null;
            });
            $secondaryCurrentMarketValueFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'current_market_value') && $secondaryCurrencyCode !== null, function () use ($secondaryCurrentMarketValue, $secondaryCurrencyCode) {
                return $secondaryCurrentMarketValue !== null ? NumberHelper::formatNumberToCurrency($secondaryCurrentMarketValue, $secondaryCurrencyCode) : null;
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

                // Current Average Price
                'currentAveragePrice' => $secondaryCurrentAveragePrice,
                'currentAveragePriceFormatted' => $secondaryCurrentAveragePriceFormatted,

                // Current Cost Basis
                'currentCostBasis' => $secondaryCurrentCostBasis,
                'currentCostBasisFormatted' => $secondaryCurrentCostBasisFormatted,

                // Current Market Value
                'currentMarketValue' => $secondaryCurrentMarketValue,
                'currentMarketValueFormatted' => $secondaryCurrentMarketValueFormatted,

                // Current Monthly Income
                'currentMonthlyIncome' => $secondaryCurrentMonthlyIncome,
                'currentMonthlyIncomeFormatted' => $secondaryCurrentMonthlyIncomeFormatted,

                // Current Annual Income
                'currentAnnualIncome' => $secondaryCurrentAnnualIncome,
                'currentAnnualIncomeFormatted' => $secondaryCurrentAnnualIncomeFormatted,
            ];
        }

        return [

            // UID
            'uid' => $uid,

            // Current Shares Owned
            'currentSharesOwned' => $currentSharesOwned,
            'currentSharesOwnedFormatted' => $currentSharesOwnedFormatted,

            // Current Average Price
            'currentAveragePrice' => $currentAveragePrice,
            'currentAveragePriceFormatted' => $currentAveragePriceFormatted,

            // Current Cost Basis
            'currentCostBasis' => $currentCostBasis,
            'currentCostBasisFormatted' => $currentCostBasisFormatted,

            // Current Market Value
            'currentMarketValue' => $currentMarketValue,
            'currentMarketValueFormatted' => $currentMarketValueFormatted,

            // Current Dividend Yield
            'currentDividendYield' => $currentDividendYield,
            'currentDividendYieldFormatted' => $currentDividendYieldFormatted,

            // Current Monthly Income
            'currentMonthlyIncome' => $currentMonthlyIncome,
            'currentMonthlyIncomeFormatted' => $currentMonthlyIncomeFormatted,

            // Current Annual Income
            'currentAnnualIncome' => $currentAnnualIncome,
            'currentAnnualIncomeFormatted' => $currentAnnualIncomeFormatted,

            // Current Yield on Cost
            'currentYieldOnCost' => $currentYieldOnCost,
            'currentYieldOnCostFormatted' => $currentYieldOnCostFormatted,

            // Percentage of Portfolio
            'percentageOfPortfolio' => $percentageOfPortfolio,
            'percentageOfPortfolioFormatted' => $percentageOfPortfolioFormatted,

            // Security
            'security' => $security,

            // Secondary Currency
            'secondaryCurrency' => $secondaryCurrency,
        ];
    }
}

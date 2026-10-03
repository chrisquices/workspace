<?php

namespace App\Http\Resources;

use App\Helpers\NumberHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

class PortfolioHoldingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $portfolioHoldings = $this->resource;

        // Items
        $rawItems = $portfolioHoldings['items'] ?? null;
        $items = $this->when(Arr::exists($portfolioHoldings, 'items'), function () use ($rawItems) {
            return $rawItems !== null ? PortfolioHoldingItemResource::collection($rawItems) : null;
        });

        // Totals
        $rawTotals = $portfolioHoldings['totals'] ?? [];

        // Total Holdings Count
        $totalHoldingsCount = $this->when(Arr::exists($rawTotals, 'total_holdings_count'), function () use ($rawTotals) {
            return $rawTotals['total_holdings_count'] !== null ? Arr::integer($rawTotals, 'total_holdings_count') : null;
        });
        $totalHoldingsCountFormatteds = $this->when(Arr::exists($rawTotals, 'total_holdings_count'), function () use ($totalHoldingsCount) {
            return $totalHoldingsCount !== null ? NumberHelper::formatNumberWithSeparators($totalHoldingsCount) : null;
        });

        // Total Current Market Value
        $totalCurrentMarketValue = $this->when(Arr::exists($rawTotals, 'total_current_market_value'), function () use ($rawTotals) {
            return $rawTotals['total_current_market_value'] !== null ? Arr::float($rawTotals, 'total_current_market_value') : null;
        });
        $totalCurrentMarketValueFormatted = $this->when(Arr::exists($rawTotals, 'total_current_market_value'), function () use ($totalCurrentMarketValue) {
            return $totalCurrentMarketValue !== null ? NumberHelper::formatNumberToCurrency($totalCurrentMarketValue) : null;
        });

        // Total Current Dividend Yield
        $totalCurrentDividendYield = $this->when(Arr::exists($rawTotals, 'total_current_dividend_yield'), function () use ($rawTotals) {
            return $rawTotals['total_current_dividend_yield'] !== null ? Arr::float($rawTotals, 'total_current_dividend_yield') : null;
        });
        $totalCurrentDividendYieldFormatted = $this->when(Arr::exists($rawTotals, 'total_current_dividend_yield'), function () use ($totalCurrentDividendYield) {
            return $totalCurrentDividendYield !== null ? NumberHelper::formatNumberToPercentage($totalCurrentDividendYield) : null;
        });

        // Average Current Yield on Cost
        $averageCurrentYieldOnCost = $this->when(Arr::exists($rawTotals, 'average_current_yield_on_cost'), function () use ($rawTotals) {
            return $rawTotals['average_current_yield_on_cost'] !== null ? Arr::float($rawTotals, 'average_current_yield_on_cost') : null;
        });
        $averageCurrentYieldOnCostFormatted = $this->when(Arr::exists($rawTotals, 'average_current_yield_on_cost'), function () use ($averageCurrentYieldOnCost) {
            return $averageCurrentYieldOnCost !== null ? NumberHelper::formatNumberToPercentage($averageCurrentYieldOnCost) : null;
        });

        // Total Current Monthly Income
        $totalCurrentMonthlyIncome = $this->when(Arr::exists($rawTotals, 'total_current_monthly_income'), function () use ($rawTotals) {
            return $rawTotals['total_current_monthly_income'] !== null ? Arr::float($rawTotals, 'total_current_monthly_income') : null;
        });
        $totalCurrentMonthlyIncomeFormatted = $this->when(Arr::exists($rawTotals, 'total_current_monthly_income'), function () use ($totalCurrentMonthlyIncome) {
            return $totalCurrentMonthlyIncome !== null ? NumberHelper::formatNumberToCurrency($totalCurrentMonthlyIncome) : null;
        });

        // Total Current Annual Income
        $totalCurrentAnnualIncome = $this->when(Arr::exists($rawTotals, 'total_current_annual_income'), function () use ($rawTotals) {
            return $rawTotals['total_current_annual_income'] !== null ? Arr::float($rawTotals, 'total_current_annual_income') : null;
        });
        $totalCurrentAnnualIncomeFormatted = $this->when(Arr::exists($rawTotals, 'total_current_annual_income'), function () use ($totalCurrentAnnualIncome) {
            return $totalCurrentAnnualIncome !== null ? NumberHelper::formatNumberToCurrency($totalCurrentAnnualIncome) : null;
        });

        // Secondary Currency
        $secondaryCurrency = null;
        $secondaryCurrencyData = $rawTotals['secondary_currency'] ?? null;

        if (is_array($secondaryCurrencyData)) {

            // Code
            $secondaryCurrencyCode = $secondaryCurrencyData['currency']['code'] ?? null;

            // Total Current Market Value
            $secondaryTotalCurrentMarketValue = $this->when(Arr::exists($secondaryCurrencyData, 'total_current_market_value'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['total_current_market_value'] !== null ? Arr::float($secondaryCurrencyData, 'total_current_market_value') : null;
            });
            $secondaryTotalCurrentMarketValueFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'total_current_market_value') && $secondaryCurrencyCode !== null, function () use ($secondaryTotalCurrentMarketValue, $secondaryCurrencyCode) {
                return $secondaryTotalCurrentMarketValue !== null ? NumberHelper::formatNumberToCurrency($secondaryTotalCurrentMarketValue, $secondaryCurrencyCode) : null;
            });

            // Total Current Monthly Income
            $secondaryTotalCurrentMonthlyIncome = $this->when(Arr::exists($secondaryCurrencyData, 'total_current_monthly_income'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['total_current_monthly_income'] !== null ? Arr::float($secondaryCurrencyData, 'total_current_monthly_income') : null;
            });
            $secondaryTotalCurrentMonthlyIncomeFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'total_current_monthly_income') && $secondaryCurrencyCode !== null, function () use ($secondaryTotalCurrentMonthlyIncome, $secondaryCurrencyCode) {
                return $secondaryTotalCurrentMonthlyIncome !== null ? NumberHelper::formatNumberToCurrency($secondaryTotalCurrentMonthlyIncome, $secondaryCurrencyCode) : null;
            });

            // Total Current Annual Income
            $secondaryTotalCurrentAnnualIncome = $this->when(Arr::exists($secondaryCurrencyData, 'total_current_annual_income'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['total_current_annual_income'] !== null ? Arr::float($secondaryCurrencyData, 'total_current_annual_income') : null;
            });
            $secondaryTotalCurrentAnnualIncomeFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'total_current_annual_income') && $secondaryCurrencyCode !== null, function () use ($secondaryTotalCurrentAnnualIncome, $secondaryCurrencyCode) {
                return $secondaryTotalCurrentAnnualIncome !== null ? NumberHelper::formatNumberToCurrency($secondaryTotalCurrentAnnualIncome, $secondaryCurrencyCode) : null;
            });

            $secondaryCurrency = [

                // Total Current Market Value
                'totalCurrentMarketValue' => $secondaryTotalCurrentMarketValue,
                'totalCurrentMarketValueFormatted' => $secondaryTotalCurrentMarketValueFormatted,

                // Total Current Monthly Income
                'totalCurrentMonthlyIncome' => $secondaryTotalCurrentMonthlyIncome,
                'totalCurrentMonthlyIncomeFormatted' => $secondaryTotalCurrentMonthlyIncomeFormatted,

                // Total Current Annual Income
                'totalCurrentAnnualIncome' => $secondaryTotalCurrentAnnualIncome,
                'totalCurrentAnnualIncomeFormatted' => $secondaryTotalCurrentAnnualIncomeFormatted,
            ];
        }

        // Totals
        $totals = $this->when(Arr::exists($portfolioHoldings, 'totals'), ($portfolioHoldings['totals'] ?? null) !== null ? [

            // Total Holdings Count
            'totalHoldingsCount' => $totalHoldingsCount,
            'totalHoldingsCountFormatted' => $totalHoldingsCountFormatteds,

            // Total Current Market Value
            'totalCurrentMarketValue' => $totalCurrentMarketValue,
            'totalCurrentMarketValueFormatted' => $totalCurrentMarketValueFormatted,

            // Total Current Dividend Yield
            'totalCurrentDividendYield' => $totalCurrentDividendYield,
            'totalCurrentDividendYieldFormatted' => $totalCurrentDividendYieldFormatted,

            // Average Current Yield on Cost
            'averageCurrentYieldOnCost' => $averageCurrentYieldOnCost,
            'averageCurrentYieldOnCostFormatted' => $averageCurrentYieldOnCostFormatted,

            // Total Current Monthly Income
            'totalCurrentMonthlyIncome' => $totalCurrentMonthlyIncome,
            'totalCurrentMonthlyIncomeFormatted' => $totalCurrentMonthlyIncomeFormatted,

            // Total Current Annual Income
            'totalCurrentAnnualIncome' => $totalCurrentAnnualIncome,
            'totalCurrentAnnualIncomeFormatted' => $totalCurrentAnnualIncomeFormatted,

            // Secondary Currency
            'secondaryCurrency' => $secondaryCurrency,
        ] : null);

        return [

            // Items
            'items' => $items,

            // Totals
            'totals' => $totals,
        ];
    }
}

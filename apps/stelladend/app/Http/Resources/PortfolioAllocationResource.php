<?php

namespace App\Http\Resources;

use App\Helpers\NumberHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

class PortfolioAllocationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $allocations = $this->resource;

        // Items
        $rawItems = $allocations['items'] ?? null;
        $items = $this->when(Arr::exists($allocations, 'items'), function () use ($rawItems) {
            return $rawItems !== null ? PortfolioAllocationItemResource::collection($rawItems) : null;
        });

        // Totals
        $rawTotals = $allocations['totals'] ?? [];

        // Total Holdings Count
        $totalHoldingsCount = $this->when(Arr::exists($rawTotals, 'total_holdings_count'), function () use ($rawTotals) {
            return $rawTotals['total_holdings_count'] !== null ? Arr::integer($rawTotals, 'total_holdings_count') : null;
        });
        $totalHoldingsCountFormatted = $this->when(Arr::exists($rawTotals, 'total_holdings_count'), function () use ($totalHoldingsCount) {
            return $totalHoldingsCount !== null ? NumberHelper::formatNumberWithSeparators($totalHoldingsCount) : null;
        });

        // Total Value
        $totalValue = $this->when(Arr::exists($rawTotals, 'total_value'), function () use ($rawTotals) {
            return $rawTotals['total_value'] !== null ? Arr::float($rawTotals, 'total_value') : null;
        });
        $totalValueFormatted = $this->when(Arr::exists($rawTotals, 'total_value'), function () use ($totalValue) {
            return $totalValue !== null ? NumberHelper::formatNumberToCurrency($totalValue) : null;
        });

        // Total Income
        $totalIncome = $this->when(Arr::exists($rawTotals, 'total_income'), function () use ($rawTotals) {
            return $rawTotals['total_income'] !== null ? Arr::float($rawTotals, 'total_income') : null;
        });
        $totalIncomeFormatted = $this->when(Arr::exists($rawTotals, 'total_income'), function () use ($totalIncome) {
            return $totalIncome !== null ? NumberHelper::formatNumberToCurrency($totalIncome) : null;
        });

        // Secondary Currency
        $secondaryCurrency = null;
        $secondaryCurrencyTotals = $rawTotals['secondary_currency'] ?? null;

        if (is_array($secondaryCurrencyTotals)) {

            // Code
            $secondaryCurrencyCode = $secondaryCurrencyTotals['currency']['code'] ?? null;

            // Total Value
            $secondaryTotalValue = $this->when(Arr::exists($secondaryCurrencyTotals, 'total_value'), function () use ($secondaryCurrencyTotals) {
                return $secondaryCurrencyTotals['total_value'] !== null ? Arr::float($secondaryCurrencyTotals, 'total_value') : null;
            });
            $secondaryTotalValueFormatted = $this->when(Arr::exists($secondaryCurrencyTotals, 'total_value') && $secondaryCurrencyCode !== null, function () use ($secondaryTotalValue, $secondaryCurrencyCode) {
                return $secondaryTotalValue !== null ? NumberHelper::formatNumberToCurrency($secondaryTotalValue, $secondaryCurrencyCode) : null;
            });

            // Total Income
            $secondaryTotalIncome = $this->when(Arr::exists($secondaryCurrencyTotals, 'total_income'), function () use ($secondaryCurrencyTotals) {
                return $secondaryCurrencyTotals['total_income'] !== null ? Arr::float($secondaryCurrencyTotals, 'total_income') : null;
            });
            $secondaryTotalIncomeFormatted = $this->when(Arr::exists($secondaryCurrencyTotals, 'total_income') && $secondaryCurrencyCode !== null, function () use ($secondaryTotalIncome, $secondaryCurrencyCode) {
                return $secondaryTotalIncome !== null ? NumberHelper::formatNumberToCurrency($secondaryTotalIncome, $secondaryCurrencyCode) : null;
            });

            $secondaryCurrency = [

                // Total Value
                'totalValue' => $secondaryTotalValue,
                'totalValueFormatted' => $secondaryTotalValueFormatted,

                // Total Income
                'totalIncome' => $secondaryTotalIncome,
                'totalIncomeFormatted' => $secondaryTotalIncomeFormatted,
            ];
        }

        // Totals
        $totals = $this->when(Arr::exists($allocations, 'totals'), ($allocations['totals'] ?? null) !== null ? [

            // Total Holdings Count
            'totalHoldingsCount' => $totalHoldingsCount,
            'totalHoldingsCountFormatted' => $totalHoldingsCountFormatted,

            // Total Value
            'totalValue' => $totalValue,
            'totalValueFormatted' => $totalValueFormatted,

            // Total Income
            'totalIncome' => $totalIncome,
            'totalIncomeFormatted' => $totalIncomeFormatted,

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

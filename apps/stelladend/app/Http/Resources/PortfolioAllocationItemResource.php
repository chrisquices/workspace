<?php

namespace App\Http\Resources;

use App\Helpers\NumberHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

class PortfolioAllocationItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $allocation = $this->resource;

        // Value
        $value = $this->when(Arr::exists($allocation, 'value'), function () use ($allocation) {
            return $allocation['value'] !== null ? Arr::float($allocation, 'value') : null;
        });
        $valueFormatted = $this->when(Arr::exists($allocation, 'value'), function () use ($value) {
            return $value !== null ? NumberHelper::formatNumberToCurrency($value) : null;
        });

        // Value Percentage
        $valuePercentage = $this->when(Arr::exists($allocation, 'value_percentage'), function () use ($allocation) {
            return $allocation['value_percentage'] !== null ? Arr::float($allocation, 'value_percentage') : null;
        });
        $valuePercentageFormatted = $this->when(Arr::exists($allocation, 'value_percentage'), function () use ($valuePercentage) {
            return $valuePercentage !== null ? NumberHelper::formatNumberToPercentage($valuePercentage, 1) : null;
        });

        // Income
        $income = $this->when(Arr::exists($allocation, 'income'), function () use ($allocation) {
            return $allocation['income'] !== null ? Arr::float($allocation, 'income') : null;
        });
        $incomeFormatted = $this->when(Arr::exists($allocation, 'income'), function () use ($income) {
            return $income !== null ? NumberHelper::formatNumberToCurrency($income) : null;
        });

        // Income Percentage
        $incomePercentage = $this->when(Arr::exists($allocation, 'income_percentage'), function () use ($allocation) {
            return $allocation['income_percentage'] !== null ? Arr::float($allocation, 'income_percentage') : null;
        });
        $incomePercentageFormatted = $this->when(Arr::exists($allocation, 'income_percentage'), function () use ($incomePercentage) {
            return $incomePercentage !== null ? NumberHelper::formatNumberToPercentage($incomePercentage, 1) : null;
        });

        // Security
        $security = $this->when(Arr::exists($allocation, 'security'), function () use ($allocation) {
            return $allocation['security'] !== null ? SecurityResource::make($allocation['security']) : null;
        });

        // Secondary Currency
        $secondaryCurrency = null;
        $secondaryCurrencyData = $allocation['secondary_currency'] ?? null;

        if (is_array($secondaryCurrencyData)) {

            // Code
            $secondaryCurrencyCode = $secondaryCurrencyData['currency']['code'] ?? null;

            // Value
            $secondaryValue = $this->when(Arr::exists($secondaryCurrencyData, 'value'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['value'] !== null ? Arr::float($secondaryCurrencyData, 'value') : null;
            });
            $secondaryValueFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'value') && $secondaryCurrencyCode !== null, function () use ($secondaryValue, $secondaryCurrencyCode) {
                return $secondaryValue !== null ? NumberHelper::formatNumberToCurrency($secondaryValue, $secondaryCurrencyCode) : null;
            });

            // Income
            $secondaryIncome = $this->when(Arr::exists($secondaryCurrencyData, 'income'), function () use ($secondaryCurrencyData) {
                return $secondaryCurrencyData['income'] !== null ? Arr::float($secondaryCurrencyData, 'income') : null;
            });
            $secondaryIncomeFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'income') && $secondaryCurrencyCode !== null, function () use ($secondaryIncome, $secondaryCurrencyCode) {
                return $secondaryIncome !== null ? NumberHelper::formatNumberToCurrency($secondaryIncome, $secondaryCurrencyCode) : null;
            });

            $secondaryCurrency = [

                // Value
                'value' => $secondaryValue,
                'valueFormatted' => $secondaryValueFormatted,

                // Income
                'income' => $secondaryIncome,
                'incomeFormatted' => $secondaryIncomeFormatted,
            ];
        }

        return [

            // Value
            'value' => $value,
            'valueFormatted' => $valueFormatted,

            // Value Percentage
            'valuePercentage' => $valuePercentage,
            'valuePercentageFormatted' => $valuePercentageFormatted,

            // Income
            'income' => $income,
            'incomeFormatted' => $incomeFormatted,

            // Income Percentage
            'incomePercentage' => $incomePercentage,
            'incomePercentageFormatted' => $incomePercentageFormatted,

            // Security
            'security' => $security,

            // Secondary Currency
            'secondaryCurrency' => $secondaryCurrency,
        ];
    }
}

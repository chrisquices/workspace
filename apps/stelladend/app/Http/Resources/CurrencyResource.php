<?php

namespace App\Http\Resources;

use App\Helpers\CurrencyHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

class CurrencyResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $currency = $this->resource;

        // Code
        $code = $this->when(Arr::exists($currency, 'code'), $currency['code'] ?? null);

        // Code Position
        $codePosition = $this->when(Arr::exists($currency, 'code_position'), $currency['code_position'] ?? null);

        // Code Spacing
        $codeSpacing = $this->when(Arr::exists($currency, 'code_spacing'), $currency['code_spacing'] ?? null);

        // Symbol
        $symbol = $this->when(Arr::exists($currency, 'symbol'), $currency['symbol'] ?? null);

        // Symbol Position
        $symbolPosition = $this->when(Arr::exists($currency, 'symbol_position'), $currency['symbol_position'] ?? null);

        // Symbol Spacing
        $symbolSpacing = $this->when(Arr::exists($currency, 'symbol_spacing'), $currency['symbol_spacing'] ?? null);

        // Thousands Separator
        $thousandsSeparator = $this->when(Arr::exists($currency, 'thousands_separator'), $currency['thousands_separator'] ?? null);

        // Decimal Separator
        $decimalSeparator = $this->when(Arr::exists($currency, 'decimal_separator'), $currency['decimal_separator'] ?? null);

        // Decimal Places
        $decimalPlaces = $this->when(Arr::exists($currency, 'decimal_points'), $currency['decimal_points'] ?? null);

        // Flag URL
        $flagUrl = $this->when(Arr::exists($currency, 'code'), function () use ($code) {
            return $code !== null ? CurrencyHelper::generateCurrencyFlagUrl($code) : null;
        });

        return [

            // Code
            'code' => $code,

            // Code Position
            'codePosition' => $codePosition,

            // Code Spacing
            'codeSpacing' => $codeSpacing,

            // Symbol
            'symbol' => $symbol,

            // Symbol Position
            'symbolPosition' => $symbolPosition,

            // Symbol Spacing
            'symbolSpacing' => $symbolSpacing,

            // Thousands Separator
            'thousandsSeparator' => $thousandsSeparator,

            // Decimal Separator
            'decimalSeparator' => $decimalSeparator,

            // Decimal Places
            'decimalPlaces' => $decimalPlaces,

            // Flag URL
            'flagUrl' => $flagUrl,
        ];
    }
}

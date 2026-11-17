<?php

namespace App\Http\Resources\Generation;

use App\Helpers\NumberHelper;
use Brick\Math\RoundingMode;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GenerationEstimateResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $generationEstimate = $this->resource;

        $currency = $generationEstimate['currency'];

        $minPriceUsd = $generationEstimate['min_price_usd'];
        $minPriceUsdFormatted = NumberHelper::formatNumberToCurrency(number: $minPriceUsd, currencyCode: $currency, decimals: 4, roundingMode: RoundingMode::Floor);

        $maxPriceUsd = $generationEstimate['max_price_usd'];
        $maxPriceUsdFormatted = NumberHelper::formatNumberToCurrency(number: $maxPriceUsd, currencyCode: $currency, decimals: 4, roundingMode: RoundingMode::Ceiling);

        return [
            'currency' => $currency,
            'minPriceUsd' => $minPriceUsd,
            'minPriceUsdFormatted' => $minPriceUsdFormatted,
            'maxPriceUsd' => $maxPriceUsd,
            'maxPriceUsdFormatted' => $maxPriceUsdFormatted,
        ];
    }
}

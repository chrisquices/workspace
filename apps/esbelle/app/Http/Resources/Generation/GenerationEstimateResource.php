<?php

namespace App\Http\Resources\Generation;

use App\Helpers\NumberHelper;
use Brick\Math\RoundingMode;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class GenerationEstimateResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $generationEstimate = $this->resource;

        $currency = $generationEstimate['currency'];

        $minPriceFormatted = NumberHelper::formatNumberToCurrency(number: $generationEstimate['min_price_usd'], currencyCode: $currency, decimals: 4, roundingMode: RoundingMode::Floor);
        $maxPriceFormatted = NumberHelper::formatNumberToCurrency(number: $generationEstimate['max_price_usd'], currencyCode: $currency, decimals: 4, roundingMode: RoundingMode::Ceiling);

        return [
            'currency' => $currency,
            'minPriceUsd' => $generationEstimate['min_price_usd'],
            'maxPriceUsd' => $generationEstimate['max_price_usd'],
            'formattedPrice' => $minPriceFormatted.'–'.$maxPriceFormatted.' '.strtoupper($currency),
        ];
    }
}

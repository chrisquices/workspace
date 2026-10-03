<?php

namespace App\Http\Resources;

use App\Helpers\NumberHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LatestMarketQuoteResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $latestMarketQuote = $this->resource;

        // Close
        $close = $this->whenHas('close', function ($close) {
            return $this->whenNotNull($close !== null ? (float) $close : null);
        });
        $closeFormatted = $this->whenHas('close', function ($closeValue) use ($close) {
            return $this->whenNotNull($closeValue !== null ? NumberHelper::formatNumberToCurrency($close) : null);
        });

        return [

            // Close
            'close' => $close,
            'closeFormatted' => $closeFormatted,
        ];
    }
}

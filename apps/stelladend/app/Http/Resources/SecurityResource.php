<?php

namespace App\Http\Resources;

use App\Helpers\SecurityHelper;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SecurityResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $security = $this->resource;

        // UID
        $uid = $this->whenHas('uid');

        // Ticker
        $ticker = $this->whenHas('ticker');

        // Name
        $name = $this->whenHas('name');

        // Description
        $description = $this->whenHas('description');

        // Type
        $type = $this->whenHas('type');

        // Market
        $market = $this->whenHas('market');

        // Color
        $color = $this->whenHas('color');

        // Dividend Payout Frequency
        $dividendPayoutFrequency = $this->whenHas('dividend_payout_frequency');

        // Is Active
        $isActive = $this->whenHas('is_active');

        // Listed At
        $listedAt = $this->whenHas('listed_at', function (?CarbonInterface $listedAt) {
            return $listedAt?->toDateString();
        });

        // First Traded At
        $firstTradedAt = $this->whenHas('first_traded_at', function (?CarbonInterface $firstTradedAt) {
            return $firstTradedAt?->toDateString();
        });

        // Last Traded At
        $lastTradedAt = $this->whenHas('last_traded_at', function (?CarbonInterface $lastTradedAt) {
            return $lastTradedAt?->toDateString();
        });

        // Logo URL
        $logoUrl = $this->whenHas('ticker', function () use ($ticker) {
            return $this->whenNotNull($ticker !== null ? SecurityHelper::generateLogoUrlFromTicker($ticker) : null);
        });

        // Latest Market Quote
        $latestMarketQuote = $this->whenLoaded('latestMarketQuote', function ($latestMarketQuote) {
            return LatestMarketQuoteResource::make($latestMarketQuote);
        });

        return [

            // UID
            'uid' => $uid,

            // Ticker
            'ticker' => $ticker,

            // Name
            'name' => $name,

            // Description
            'description' => $description,

            // Type
            'type' => $type,

            // Market
            'market' => $market,

            // Color
            'color' => $color,

            // Dividend Payout Frequency
            'dividendPayoutFrequency' => $dividendPayoutFrequency,

            // Is Active
            'isActive' => $isActive,

            // Listed At
            'listedAt' => $listedAt,

            // First Traded At
            'firstTradedAt' => $firstTradedAt,

            // Last Traded At
            'lastTradedAt' => $lastTradedAt,

            // Logo URL
            'logoUrl' => $logoUrl,

            // Latest Market Quote
            'latestMarketQuote' => $latestMarketQuote,
        ];
    }
}

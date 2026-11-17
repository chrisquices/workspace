<?php

namespace App\Http\Resources\Usage;

use App\Helpers\NumberHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UsageReconciliationTotalResource extends JsonResource
{

    /**
     * @return array{localProviderCost: string, localProviderCostFormatted: string, providerReportedCost: string, providerReportedCostFormatted: string, difference: string, differenceFormatted: string}
     */
    public function toArray(Request $request): array
    {
        $total = $this->resource;

        $localProviderCost = $total['localProviderCost'];
        $localProviderCostFormatted = NumberHelper::formatNumberToCurrency(number: $localProviderCost, decimals: 12);
        $providerReportedCost = $total['providerReportedCost'];
        $providerReportedCostFormatted = NumberHelper::formatNumberToCurrency(number: $providerReportedCost, decimals: 12);
        $difference = $total['difference'];
        $differenceFormatted = NumberHelper::formatNumberToCurrency(number: $difference, decimals: 12);

        return [
            'localProviderCost' => $localProviderCost,
            'localProviderCostFormatted' => $localProviderCostFormatted,
            'providerReportedCost' => $providerReportedCost,
            'providerReportedCostFormatted' => $providerReportedCostFormatted,
            'difference' => $difference,
            'differenceFormatted' => $differenceFormatted,
        ];
    }
}

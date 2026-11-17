<?php

namespace App\Http\Resources\Generation;

use App\Helpers\NumberHelper;
use App\Models\Generation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Generation */
class GenerationResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $uuid = $resource->uuid;
        $providerGenerationId = $resource->provider_generation_id;
        $prompt = $resource->prompt;
        $size = $resource->size;
        $quality = $resource->quality;
        $status = $resource->status;
        $referenceImages = $resource->reference_images;
        $actualCost = $resource->actual_cost;
        $actualCostDecimals = max(2, strlen(rtrim(explode('.', $actualCost ?? '')[1] ?? '', '0')));
        $actualCostFormatted = $actualCost === null ? 'Pending' : NumberHelper::formatNumberToCurrency($actualCost, decimals: $actualCostDecimals);
        $imageUrl = $resource->image_url;
        $imageExpired = $resource->image_url_expires_at?->isPast() ?? false;
        $errorMessage = $resource->error_message;
        $metadata = [
            'Dimensions' => str_replace('x', ' × ', $size),
            'Quality' => $quality,
            'Reference images' => count($referenceImages),
            'Actual cost' => $actualCostFormatted,
            'Created' => $resource->created_at?->utc()->format('M j, Y H:i T') ?? '—',
            'Completed' => $resource->completed_at?->utc()->format('M j, Y H:i T') ?? '—',
        ];

        return [
            'uuid' => $uuid,
            'providerGenerationId' => $providerGenerationId,
            'prompt' => $prompt,
            'size' => $size,
            'quality' => $quality,
            'status' => $status,
            'referenceImages' => $referenceImages,
            'metadata' => $metadata,
            'imageUrl' => $imageUrl,
            'imageExpired' => $imageExpired,
            'errorMessage' => $errorMessage,
        ];
    }
}

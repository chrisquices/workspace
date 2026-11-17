<?php

namespace App\Http\Resources\Generation;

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
        $prompt = $resource->prompt;
        $size = $resource->size;
        $quality = $resource->quality;
        $status = $resource->status;
        $referenceImages = $resource->reference_images;
        $estimatedCost = $resource->estimated_cost;
        $actualCost = $resource->actual_cost;
        $imageUrl = $resource->image_url;
        $imageUrlExpiresAt = $resource->image_url_expires_at?->toISOString();
        $imageExpired = $resource->image_url_expires_at?->isPast() ?? false;
        $errorCode = $resource->error_code;
        $errorMessage = $resource->error_message;
        $createdAt = $resource->created_at?->toISOString();
        $createdAtFormatted = $resource->created_at?->utc()->format('M j, Y H:i').' UTC';
        $completedAt = $resource->completed_at?->toISOString();

        return [
            'uuid' => $uuid,
            'prompt' => $prompt,
            'size' => $size,
            'quality' => $quality,
            'status' => $status,
            'referenceImages' => $referenceImages,
            'estimatedCost' => $estimatedCost,
            'actualCost' => $actualCost,
            'imageUrl' => $imageUrl,
            'imageUrlExpiresAt' => $imageUrlExpiresAt,
            'imageExpired' => $imageExpired,
            'errorCode' => $errorCode,
            'errorMessage' => $errorMessage,
            'createdAt' => $createdAt,
            'createdAtFormatted' => $createdAtFormatted,
            'completedAt' => $completedAt,
        ];
    }
}

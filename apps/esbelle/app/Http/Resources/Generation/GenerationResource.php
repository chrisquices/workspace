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
        $providerGenerationId = $resource->provider_generation_id;
        $prompt = $resource->prompt;
        $size = $resource->size;
        $quality = $resource->quality;
        $status = $resource->status;
        $referenceImages = $resource->reference_images;
        $estimatedCost = $resource->estimated_cost;
        $actualCost = $resource->actual_cost;
        $providerCost = $resource->provider_cost;
        $inputTextTokens = $resource->input_text_tokens;
        $inputImageTokens = $resource->input_image_tokens;
        $outputTokens = $resource->output_tokens;
        $reasoningTokens = $resource->reasoning_tokens;
        $imageUrl = $resource->image_url;
        $imageUrlExpiresAt = $resource->image_url_expires_at?->toISOString();
        $imageExpired = $resource->image_url_expires_at?->isPast() ?? false;
        $errorCode = $resource->error_code;
        $errorMessage = $resource->error_message;
        $createdAt = $resource->created_at?->toISOString();
        $createdAtFormatted = $resource->created_at?->utc()->format('M j, Y H:i').' UTC';
        $completedAt = $resource->completed_at?->toISOString();
        $startedAt = $resource->started_at?->toISOString();

        return [
            'uuid' => $uuid,
            'providerGenerationId' => $providerGenerationId,
            'prompt' => $prompt,
            'size' => $size,
            'quality' => $quality,
            'status' => $status,
            'referenceImages' => $referenceImages,
            'estimatedCost' => $estimatedCost,
            'actualCost' => $actualCost,
            'providerCost' => $providerCost,
            'inputTextTokens' => $inputTextTokens,
            'inputImageTokens' => $inputImageTokens,
            'outputTokens' => $outputTokens,
            'reasoningTokens' => $reasoningTokens,
            'imageUrl' => $imageUrl,
            'imageUrlExpiresAt' => $imageUrlExpiresAt,
            'imageExpired' => $imageExpired,
            'errorCode' => $errorCode,
            'errorMessage' => $errorMessage,
            'createdAt' => $createdAt,
            'createdAtFormatted' => $createdAtFormatted,
            'completedAt' => $completedAt,
            'startedAt' => $startedAt,
        ];
    }
}

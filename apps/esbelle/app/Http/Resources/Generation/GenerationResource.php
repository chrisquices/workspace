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
        return [
            'uuid' => $this->uuid,
            'prompt' => $this->prompt,
            'size' => $this->size,
            'quality' => $this->quality,
            'status' => $this->status,
            'referenceImages' => $this->reference_images,
            'estimatedCost' => $this->estimated_cost,
            'actualCost' => $this->actual_cost,
            'imageUrl' => $this->image_url,
            'imageUrlExpiresAt' => $this->image_url_expires_at?->toISOString(),
            'imageExpired' => $this->image_url_expires_at?->isPast() ?? false,
            'errorCode' => $this->error_code,
            'errorMessage' => $this->error_message,
            'createdAt' => $this->created_at?->toISOString(),
            'createdAtFormatted' => $this->created_at?->utc()->format('M j, Y H:i').' UTC',
            'completedAt' => $this->completed_at?->toISOString(),
        ];
    }
}

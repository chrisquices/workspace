<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PreferredModelResource extends JsonResource
{

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $preferredModel = $this->resource;

        $id = $this->whenHas('id');
        $providerId = $this->whenHas('provider_id');
        $modelId = $this->whenHas('model_id');
        $name = $this->whenHas('name');

        $hasMetadata = isset($preferredModel->metadata);
        $cost = $this->when($hasMetadata, function () use ($preferredModel) {
            return $preferredModel->metadata['cost'] ?? [];
        });
        $limit = $this->when($hasMetadata, function () use ($preferredModel) {
            return $preferredModel->metadata['limit'] ?? null;
        });
        $capabilities = $this->when($hasMetadata, function () use ($preferredModel) {
            return $preferredModel->metadata['capabilities'] ?? null;
        });
        $variants = $this->when($hasMetadata, function () use ($preferredModel) {
            return array_column($preferredModel->metadata['variants'] ?? [], 'id');
        });
        $status = $this->when($hasMetadata, function () use ($preferredModel) {
            return $preferredModel->metadata['status'] ?? null;
        });
        $enabled = $this->when($hasMetadata, function () use ($preferredModel) {
            return $preferredModel->metadata['enabled'] ?? null;
        });

        $metadata = [
            'cost' => $cost,
            'limit' => $limit,
            'capabilities' => $capabilities,
            'variants' => $variants,
            'status' => $status,
            'enabled' => $enabled,
        ];

        return [
            'id' => $id,
            'providerId' => $providerId,
            'modelId' => $modelId,
            'name' => $name,
            'metadata' => $metadata,
        ];
    }
}

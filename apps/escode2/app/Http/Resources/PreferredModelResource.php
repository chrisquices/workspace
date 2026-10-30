<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Number;
use Illuminate\Support\Str;

class PreferredModelResource extends JsonResource
{
    private const VARIANT_LABELS = [
        'none' => 'Auto',
        'minimal' => 'Minimal',
        'low' => 'Low',
        'medium' => 'Medium',
        'high' => 'High',
        'xhigh' => 'XHigh',
        'max' => 'Max',
        'ultra' => 'Ultra',
    ];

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
            return $this->formatNumbers($preferredModel->metadata['cost'] ?? [], currency: true);
        });
        $limit = $this->when($hasMetadata, function () use ($preferredModel) {
            $limit = $preferredModel->metadata['limit'] ?? null;

            return $limit === null ? null : $this->formatNumbers($limit);
        });
        $capabilities = $this->when($hasMetadata, function () use ($preferredModel) {
            $capabilities = $preferredModel->metadata['capabilities'] ?? null;

            if ($capabilities === null) {
                return null;
            }

            foreach (['input', 'output'] as $direction) {
                if (isset($capabilities[$direction])) {
                    $capabilities[$direction.'Formatted'] = array_map(function (string $modality): string {
                        return $modality === 'pdf' ? 'PDF' : Str::headline($modality);
                    }, $capabilities[$direction]);
                }
            }

            return $this->formatNumbers($capabilities);
        });
        $variants = $this->when($hasMetadata, function () use ($preferredModel) {
            return array_column($preferredModel->metadata['variants'] ?? [], 'id');
        });
        $variantsFormatted = $this->when($hasMetadata, function () use ($variants) {
            return array_map(function (string $variant): string {
                return self::VARIANT_LABELS[$variant] ?? Str::headline($variant);
            }, $variants);
        });
        $status = $this->when($hasMetadata, function () use ($preferredModel) {
            return $preferredModel->metadata['status'] ?? null;
        });
        $statusFormatted = $this->when($hasMetadata, function () use ($status) {
            return $status === null ? null : Str::headline($status);
        });
        $enabled = $this->when($hasMetadata, function () use ($preferredModel) {
            return $preferredModel->metadata['enabled'] ?? null;
        });

        $metadata = [
            'cost' => $cost,
            'limit' => $limit,
            'capabilities' => $capabilities,
            'variants' => $variants,
            'variantsFormatted' => $variantsFormatted,
            'status' => $status,
            'statusFormatted' => $statusFormatted,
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

    /**
     * @param  array<array-key, mixed>  $values
     * @return array<array-key, mixed>
     */
    private function formatNumbers(array $values, bool $currency = false): array
    {
        $formatted = [];

        foreach ($values as $key => $value) {
            $formatted[$key] = is_array($value)
                ? $this->formatNumbers($value, currency: $currency && $key !== 'tier')
                : $value;

            if (is_string($key) && (is_int($value) || is_float($value))) {
                $formatted[$key.'Formatted'] = $currency
                    ? '$'.Number::format($value, maxPrecision: 15, locale: 'en')
                    : Number::abbreviate($value);
            }
        }

        return $formatted;
    }
}

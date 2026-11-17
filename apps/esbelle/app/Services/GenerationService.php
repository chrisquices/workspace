<?php

namespace App\Services;

use App\Integrations\PixelforgeApiIntegration;
use App\Models\Generation;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Cache;

class GenerationService
{
    private const PRICE_MULTIPLIER = '1.25';

    public function __construct(
        private readonly PixelforgeApiIntegration $pixelforge,
        private readonly PixelforgePricingService $pricingService,
    ) {}

    /** @return array{currency: string, min_price_usd: string, max_price_usd: string} */
    public function estimateGeneration(string $prompt, string $size, string $quality, int $referenceImageCount): array
    {
        $cacheKey = 'pixelforge.pricing.'.hash('sha256', config('esbelle.pixelforge.base_url').'/'.config('esbelle.pixelforge.api_version'));
        $pricing = Cache::remember($cacheKey, 300, fn (): array => $this->pixelforge->getPricing());
        $estimate = $this->pricingService->estimate($pricing, $prompt, $size, $quality, $referenceImageCount);

        return [
            'currency' => $estimate['currency'],
            'min_price_usd' => (string) BigDecimal::of($estimate['min_cost_usd'])->multipliedBy(self::PRICE_MULTIPLIER),
            'max_price_usd' => (string) BigDecimal::of($estimate['max_cost_usd'])->multipliedBy(self::PRICE_MULTIPLIER),
        ];
    }

    /** @return Collection<int, Generation> */
    public function getGenerations(int $userId, ?string $search = null, string $sortBy = 'created_at', string $sortDirection = 'desc'): Collection
    {
        $generations = Generation::query()->where('user_id', $userId);

        if ($search !== null && $search !== '') {
            $generations->whereLike('prompt', '%'.$search.'%');
        }

        $sortColumn = match ($sortBy) {
            'prompt' => 'prompt',
            default => 'created_at',
        };

        return $generations
            ->orderBy($sortColumn, $sortDirection === 'asc' ? 'asc' : 'desc')
            ->orderByDesc('id')
            ->get();
    }
}

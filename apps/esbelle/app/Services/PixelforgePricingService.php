<?php

namespace App\Services;

use App\Integrations\PixelforgeApiIntegration;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use InvalidArgumentException;

class PixelforgePricingService
{
    private const TOKEN_TYPES = ['input_text_tokens', 'input_image_tokens', 'output_tokens', 'reasoning_tokens'];

    /**
     * Uses a snapshot from getPricing(). Returns provider cost bounds, without markup.
     * Bounds conservatively round token counts; money is never rounded.
     *
     * @param  array<string, mixed>  $pricing
     * @return array{currency: string, min_cost_usd: string, max_cost_usd: string}
     */
    public function estimate(
        array $pricing,
        string $prompt,
        string $size = '1024x1024',
        string $quality = 'medium',
        int $referenceImageCount = 0,
    ): array {
        Validator::make(compact('prompt', 'size', 'quality', 'referenceImageCount'), [
            'prompt' => ['required', 'string', 'max:4000'],
            'size' => ['required', Rule::in(PixelforgeApiIntegration::SIZES)],
            'quality' => ['required', Rule::in(PixelforgeApiIntegration::QUALITIES)],
            'referenceImageCount' => ['integer', 'between:0,4'],
        ])->validate();

        $tokens = $pricing['tokens'] ?? null;

        if (($pricing['object'] ?? null) !== 'pricing'
            || ($pricing['currency'] ?? null) !== 'usd'
            || ($pricing['unit'] ?? null) !== 'per_1m_tokens'
            || ! is_array($tokens)
            || ! is_array($pricing['rates'] ?? null)) {
            throw new InvalidArgumentException('Invalid Pixelforge pricing snapshot.');
        }

        $charactersPerToken = $this->tokenCount($tokens['characters_per_text_token'] ?? null);
        $referenceTokens = $this->tokenCount($tokens['per_reference_image'] ?? null);
        $outputTokens = $this->tokenCount($tokens['output'][$quality][$size] ?? null);
        $minReasoning = $this->tokenCount($tokens['reasoning'][$quality]['min'] ?? null);
        $maxReasoning = $this->tokenCount($tokens['reasoning'][$quality]['max'] ?? null);
        $variance = $tokens['text_token_variance'] ?? null;

        if ($charactersPerToken === 0 || $minReasoning > $maxReasoning
            || ! is_numeric($variance) || $variance < 0 || $variance > 1) {
            throw new InvalidArgumentException('Invalid Pixelforge token estimates.');
        }

        $baseTextTokens = BigDecimal::of(mb_strlen($prompt, 'UTF-8'))
            ->dividedBy($charactersPerToken, 0, RoundingMode::Ceiling);
        $minTextTokens = $baseTextTokens->multipliedBy(BigDecimal::of(1)->minus((string) $variance))
            ->toScale(0, RoundingMode::Floor)->toInt();
        $maxTextTokens = $baseTextTokens->multipliedBy(BigDecimal::of(1)->plus((string) $variance))
            ->toScale(0, RoundingMode::Ceiling)->toInt();
        $usage = [
            'input_image_tokens' => BigDecimal::of($referenceTokens)->multipliedBy($referenceImageCount)->toInt(),
            'output_tokens' => $outputTokens,
        ];

        return [
            'currency' => 'usd',
            'min_cost_usd' => $this->calculateCost($usage + [
                'input_text_tokens' => $minTextTokens,
                'reasoning_tokens' => $minReasoning,
            ], $pricing['rates']),
            'max_cost_usd' => $this->calculateCost($usage + [
                'input_text_tokens' => $maxTextTokens,
                'reasoning_tokens' => $maxReasoning,
            ], $pricing['rates']),
        ];
    }

    /**
     * Uses the generation's locked-in rates, never today's pricing.
     * Pending costs are unknown; failed generations cost zero.
     *
     * @param  array<string, mixed>  $generation
     */
    public function actualCost(array $generation): ?string
    {
        if (($generation['status'] ?? null) === 'succeeded'
            && (! is_array($generation['usage'] ?? null) || ! is_array($generation['rates'] ?? null))) {
            throw new InvalidArgumentException('Completed Pixelforge generations require usage and rates.');
        }

        return match ($generation['status'] ?? null) {
            'queued', 'processing' => null,
            'failed' => '0.000000000',
            'succeeded' => $this->calculateCost($generation['usage'] ?? [], $generation['rates'] ?? []),
            default => throw new InvalidArgumentException('Invalid Pixelforge generation status.'),
        };
    }

    /**
     * Rates are USD per million tokens. Nine decimal places match provider usage.
     *
     * @param  array<string, mixed>  $usage
     * @param  array<string, mixed>  $rates
     */
    public function calculateCost(array $usage, array $rates): string
    {
        $cost = BigDecimal::of(0);

        foreach (self::TOKEN_TYPES as $type) {
            $count = $this->tokenCount($usage[$type] ?? null);
            $rate = $rates[$type] ?? null;

            if (! is_string($rate) || ! preg_match('/\A[0-9]+(?:\.[0-9]+)?\z/', $rate)) {
                throw new InvalidArgumentException('Pixelforge rates must be nonnegative decimal strings.');
            }

            $cost = $cost->plus(BigDecimal::of($rate)->multipliedBy($count));
        }

        return (string) $cost->dividedBy(1_000_000, 9);
    }

    private function tokenCount(mixed $value): int
    {
        if (! is_int($value) || $value < 0) {
            throw new InvalidArgumentException('Pixelforge token counts must be nonnegative integers.');
        }

        return $value;
    }
}

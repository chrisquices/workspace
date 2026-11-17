<?php

namespace App\Helpers;

use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use InvalidArgumentException;

class PixelforgeApiHelper
{
    public static function estimate(array $pricing, string $prompt, string $size = '1024x1024', string $quality = 'medium', int $referenceImageCount = 0): array
    {
        $tokens = $pricing['tokens'];
        $charactersPerToken = $tokens['characters_per_text_token'];
        $referenceTokens = $tokens['per_reference_image'];
        $outputTokens = $tokens['output'][$quality][$size];
        $minReasoning = $tokens['reasoning'][$quality]['min'];
        $maxReasoning = $tokens['reasoning'][$quality]['max'];
        $variance = $tokens['text_token_variance'];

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
            'minCostUsd' => self::calculateCost($usage + [
                'input_text_tokens' => $minTextTokens,
                'reasoning_tokens' => $minReasoning,
            ], $pricing['rates']),
            'maxCostUsd' => self::calculateCost($usage + [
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
    public static function actualCost(array $generation): ?string
    {
        if (($generation['status'] ?? null) === 'succeeded'
            && (! is_array($generation['usage'] ?? null) || ! is_array($generation['rates'] ?? null))) {
            throw new InvalidArgumentException('Completed Pixelforge generations require usage and rates.');
        }

        return match ($generation['status'] ?? null) {
            'queued', 'processing' => null,
            'failed' => '0.000000000',
            'succeeded' => self::calculateCost($generation['usage'] ?? [], $generation['rates'] ?? []),
            default => throw new InvalidArgumentException('Invalid Pixelforge generation status.'),
        };
    }

    /**
     * Rates are USD per million tokens. Nine decimal places match provider usage.
     *
     * @param  array<string, mixed>  $usage
     * @param  array<string, mixed>  $rates
     */
    public static function calculateCost(array $usage, array $rates): string
    {
        $cost = BigDecimal::of(0);

        foreach (config('pixelforge.tokenTypes') as $type) {
            $count = self::tokenCount($usage[$type] ?? null);
            $rate = $rates[$type] ?? null;

            if (! is_string($rate) || ! preg_match('/\A[0-9]+(?:\.[0-9]+)?\z/', $rate)) {
                throw new InvalidArgumentException('Pixelforge rates must be nonnegative decimal strings.');
            }

            $cost = $cost->plus(BigDecimal::of($rate)->multipliedBy($count));
        }

        return (string) $cost->dividedBy(1_000_000, 9);
    }

    private static function tokenCount(mixed $value): int
    {
        if (! is_int($value) || $value < 0) {
            throw new InvalidArgumentException('Pixelforge token counts must be nonnegative integers.');
        }

        return $value;
    }
}

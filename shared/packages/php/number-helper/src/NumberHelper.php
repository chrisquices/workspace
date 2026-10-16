<?php

namespace Workspace\NumberHelper;

use NumberFormatter;

class NumberHelper
{
    public static function formatNumberWithSeparators(int|float $number, int $decimals = 0): string
    {
        return number_format($number, $decimals, '.', ',');
    }

    /**
     * Per-call settings override the bundled defaults for the selected currency.
     *
     * @param  array{thousands_separator?: string, decimal_separator?: string, decimal_points?: int, symbol?: string}  $currencySettings
     */
    public static function formatNumberToCurrency(int|float $number, string $currencyCode = 'USD', array $currencySettings = []): string
    {
        static $currencies = [
            'USD' => [
                'symbol' => '$',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'PYG' => [
                'symbol' => '₲',
                'thousands_separator' => '.',
                'decimal_separator' => ',',
                'decimal_points' => 0,
            ],
            'EUR' => [
                'symbol' => '€',
                'thousands_separator' => '.',
                'decimal_separator' => ',',
                'decimal_points' => 2,
            ],
            'GBP' => [
                'symbol' => '£',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'JPY' => [
                'symbol' => '¥',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 0,
            ],
            'AUD' => [
                'symbol' => 'A$',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'CAD' => [
                'symbol' => 'C$',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'CHF' => [
                'symbol' => 'CHF',
                'thousands_separator' => '\'',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'CNY' => [
                'symbol' => '¥',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'INR' => [
                'symbol' => '₹',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'BRL' => [
                'symbol' => 'R$',
                'thousands_separator' => '.',
                'decimal_separator' => ',',
                'decimal_points' => 2,
            ],
            'ZAR' => [
                'symbol' => 'R',
                'thousands_separator' => ' ',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'MXN' => [
                'symbol' => '$',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'SEK' => [
                'symbol' => 'kr',
                'thousands_separator' => ' ',
                'decimal_separator' => ',',
                'decimal_points' => 2,
            ],
            'NZD' => [
                'symbol' => 'NZ$',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'SGD' => [
                'symbol' => 'S$',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'HKD' => [
                'symbol' => 'HK$',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 2,
            ],
            'KRW' => [
                'symbol' => '₩',
                'thousands_separator' => ',',
                'decimal_separator' => '.',
                'decimal_points' => 0,
            ],
            'NOK' => [
                'symbol' => 'kr',
                'thousands_separator' => ' ',
                'decimal_separator' => ',',
                'decimal_points' => 2,
            ],
            'TRY' => [
                'symbol' => '₺',
                'thousands_separator' => '.',
                'decimal_separator' => ',',
                'decimal_points' => 2,
            ],
            'RUB' => [
                'symbol' => '₽',
                'thousands_separator' => ' ',
                'decimal_separator' => ',',
                'decimal_points' => 2,
            ],
        ];

        $currency = array_replace($currencies[$currencyCode] ?? [], $currencySettings);
        $thousandsSeparator = $currency['thousands_separator'] ?? ',';
        $decimalSeparator = $currency['decimal_separator'] ?? '.';
        $decimalPoints = $currency['decimal_points'] ?? 2;
        $symbol = $currency['symbol'] ?? '$';
        $isNegative = $number < 0;
        $formattedNumber = number_format(abs($number), $decimalPoints, $decimalSeparator, $thousandsSeparator);

        return ($isNegative ? '-'.$symbol : $symbol).$formattedNumber;
    }

    public static function formatNumberToPercentage(int|float $number, int $maxSignificantDecimal = 2, string $locale = 'en'): string|false
    {
        $formatter = new NumberFormatter($locale, NumberFormatter::PERCENT);
        $formatter->setAttribute(NumberFormatter::FRACTION_DIGITS, $maxSignificantDecimal);

        // Preserve the original helper's normalization of negative zero.
        return $formatter->format(($number ?: 0) / 100);
    }

    public static function countDecimals(int|float $number): int
    {
        $parts = explode('e', strtolower((string) $number));
        $decimalPart = substr(strrchr($parts[0], '.') ?: '', 1);
        $decimalCount = strlen(rtrim($decimalPart, '0'));
        $exponent = (int) ($parts[1] ?? 0);

        return max(0, $decimalCount - $exponent);
    }
}

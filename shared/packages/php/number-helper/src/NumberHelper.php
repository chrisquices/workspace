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
        static $currencies = null;

        $currencies ??= require __DIR__.'/../config/currencies.php';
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
        if ((int) $number == $number) {
            return 0;
        }

        $decimalStr = rtrim(substr(strrchr((string) $number, '.') ?: '', 1), '0');

        return strlen($decimalStr);
    }
}

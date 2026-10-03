<?php

namespace App\Helpers;

use Illuminate\Support\Number;

class NumberHelper
{
    public static function formatNumberWithSeparators(int|float $number, int $decimals = 0): string
    {
        return number_format($number, $decimals, '.', ',');
    }

    public static function formatNumberToCurrency(int|float $number, string $currencyCode = 'USD'): string
    {
        $currency = config("currencies.$currencyCode");
        $thousandsSeparator = $currency['thousands_separator'] ?? ',';
        $decimalSeparator = $currency['decimal_separator'] ?? '.';
        $decimalPoints = $currency['decimal_points'] ?? 2;
        $symbol = $currency['symbol'] ?? '$';

        // Check if the number is negative
        $isNegative = $number < 0;

        // Convert the number to a positive one for formatting
        $number = abs($number);

        // Format the number with the specified number of decimal places, adding trailing zeros if necessary
        $formattedNumber = number_format($number, $decimalPoints, $decimalSeparator, $thousandsSeparator);

        // Prefix with the currency symbol and append the minus sign if needed
        return ($isNegative ? '-'.$symbol : $symbol).$formattedNumber;
    }

    public static function formatNumberToPercentage(int|float $number, int $maxSignificantDecimal = 2): string|false
    {
        if (! $number) {
            return Number::percentage(0, precision: $maxSignificantDecimal);
        }

        return Number::percentage($number, precision: $maxSignificantDecimal);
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

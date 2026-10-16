<?php

use Workspace\NumberHelper\NumberHelper;

it('places the minus sign before the currency symbol', function (): void {
    $formatted = NumberHelper::formatNumberToCurrency(-1234.5);

    expect($formatted)->toBe('-$1,234.50');
});

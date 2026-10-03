<?php

namespace App\Helpers;

class CurrencyHelper
{
    public static function generateCurrencyFlagUrl(string $currencyCode): ?string
    {
        return '/img/currencies/'.rawurlencode($currencyCode).'.svg';
    }
}

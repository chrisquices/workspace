<?php

namespace App\Helpers;

class CashMovementHelper
{
    public static function matchType(string $type): string
    {
        $deposit = 'deposit';
        $withdrawal = 'withdrawal';
        $securityBuy = 'security_buy';
        $securityBuyDrip = 'security_buy_drip';
        $securitySell = 'security_sell';
        $dividend = 'dividend_received';
        $interest = 'interest';
        $other = 'other';
        $cashDividend = 'cash_dividend';

        return match ($type) {

            // System types
            'deposit' => $deposit,
            'withdrawal' => $withdrawal,
            'security_buy' => $securityBuy,
            'security_buy_drip' => $securityBuyDrip,
            'security_sell' => $securitySell,
            'dividend' => $dividend,
            'interest' => $interest,
            'other' => $other,

            // Schwab types
            'buy' => $securityBuy,
            'buy_drip' => $securityBuyDrip,
            'sell' => $securitySell,
            'wire received' => $deposit,
            'funds received' => $deposit,
            'atm withdrawal' => $withdrawal,
            'schwab atm rebate' => $deposit,
            'credit interest' => $interest,
            'reinvest dividend' => $dividend,
            'reinvest shares' => $securityBuyDrip,
            'cash dividend' => $cashDividend,

            default => 'Unknown',
        };
    }
}

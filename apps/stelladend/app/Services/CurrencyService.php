<?php

namespace App\Services;

use App\Models\FxRate;
use App\Models\User;
use Illuminate\Support\Collection;
use RuntimeException;

class CurrencyService
{
    public function getCurrency(string $code): ?array
    {
        $currency = config("currencies.$code");

        return is_array($currency) ? array_merge($currency, ['code' => $code]) : null;
    }

    public function getPrimaryCurrency(): array
    {
        $currency = $this->getCurrency('USD');

        if ($currency === null) {
            throw new RuntimeException('Primary currency [USD] is not configured.');
        }

        return $currency;
    }

    public function getSecondaryCurrency(int $userId): ?array
    {
        $preferences = User::findOrFail($userId)->preferences;

        $secondaryCurrencyCode = $preferences->getAttribute('secondary_currency_code');
        $currency = $secondaryCurrencyCode
            ? $this->getCurrency($secondaryCurrencyCode)
            : null;

        if ($currency === null || $currency['code'] === 'USD') {
            return null;
        }

        $latestFxRate = FxRate::query()
            ->where('from_currency_code', 'USD')
            ->where('to_currency_code', $currency['code'])
            ->latest('date')
            ->first();

        if (! $latestFxRate instanceof FxRate) {
            return null;
        }

        $multiplier = (float) $latestFxRate->rate;

        return [
            'currency' => $currency,
            'multiplier' => $multiplier,
        ];
    }

    public function getSecondaryCurrencies(): Collection
    {
        return collect(config('currencies'))
            ->map(function (array $currency, string $code): array {
                return array_merge($currency, ['code' => $code]);
            })
            ->filter(function (array $currency): bool {
                return $currency['code'] !== 'USD';
            })
            ->values();
    }
}

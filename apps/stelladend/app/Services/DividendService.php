<?php

namespace App\Services;

use App\Integrations\PolygonIntegration;
use App\Models\Dividend;
use App\Models\PortfolioHolding;
use App\Models\Security;

class DividendService
{
    public function __construct(private readonly PolygonIntegration $polygonIntegration) {}

    public function synchronizeLatestDividends(): array
    {
        $portfolioSecurityIds = PortfolioHolding::pluck('security_id');

        $securityIds = $portfolioSecurityIds->unique()->values();

        $securities = Security::find($securityIds);

        $storedDividends = 0;
        $securityResults = [];

        foreach ($securities as $security) {
            $dividends = $this->polygonIntegration->getDividends(ticker: $security->ticker, limit: 1000, sort: 'ex_dividend_date');

            $storedForSecurity = $this->storeDividends(security: $security, dividends: $dividends);

            $this->updateDividendFrequency(security: $security, dividends: $dividends);

            $storedDividends += $storedForSecurity;

            $securityResults[] = [
                'ticker' => $security->ticker,
                'stored' => $storedForSecurity,
            ];

            sleep(20);
        }

        return [
            'stored' => $storedDividends,
            'securities' => $securityResults,
        ];
    }

    private function storeDividends(Security $security, array $dividends): int
    {
        $storedDividends = 0;

        foreach ($dividends as $dividend) {
            $sourceReference = $dividend['id'] ?? null;
            $exDividendDate = $dividend['ex_dividend_date'] ?? null;

            if (! is_string($sourceReference) || $sourceReference === '' || ! is_string($exDividendDate) || $exDividendDate === '') {
                continue;
            }

            Dividend::updateOrCreate([
                'security_id' => $security->id,
                'source_reference' => $sourceReference,
            ], [
                'ex_dividend_date' => $exDividendDate,
                'declaration_date' => $dividend['declaration_date'] ?? null,
                'record_date' => $dividend['record_date'] ?? null,
                'payment_date' => $dividend['pay_date'] ?? null,
                'amount' => $dividend['cash_amount'] ?? null,
                'currency' => $dividend['currency'] ?? null,
                'source' => 'polygon',
            ]);

            $storedDividends++;
        }

        return $storedDividends;
    }

    private function updateDividendFrequency(Security $security, array $dividends): void
    {
        $latestDividend = end($dividends);

        if (! is_array($latestDividend)) {
            return;
        }

        $frequency = $latestDividend['frequency'] ?? null;

        if (! is_numeric($frequency)) {
            return;
        }

        $security->dividend_payout_frequency = (int) $frequency;
        $security->save();
    }
}

<?php

namespace App\Services;

use App\Models\Generation;
use Brick\Math\BigDecimal;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Collection;
use InvalidArgumentException;
use stdClass;

class UsageService
{
    public function __construct(private readonly PixelforgeApiService $pixelforgeApiService) {}

    /**
     * Reconcile all local users against the configured Pixelforge API key by UTC completion day.
     * Differences are local provider costs minus Pixelforge's reported costs, without rounding.
     * Provider failures propagate instead of being treated as zero usage.
     *
     * @return array{data: list<array{date: string, localProviderCost: string, providerReportedCost: string, difference: string}>, total: array{localProviderCost: string, providerReportedCost: string, difference: string}}
     */
    public function getReconciliation(CarbonImmutable $startDate, CarbonImmutable $endDate): array
    {
        $start = $startDate->utc()->startOfDay();
        $end = $endDate->utc()->startOfDay();
        $usageRaw = $this->pixelforgeApiService->getUsage($start->toDateString(), $end->toDateString());
        $dailyUsageRaw = $this->getDailyUsage($start, $end);
        $localCosts = [];
        $localTotal = BigDecimal::zero();

        foreach ($dailyUsageRaw as $usage) {
            $cost = BigDecimal::of($usage->provider_cost);
            $localCosts[$usage->date] = ($localCosts[$usage->date] ?? BigDecimal::zero())->plus($cost);
            $localTotal = $localTotal->plus($cost);
        }

        $data = [];

        foreach ($usageRaw['data'] as $day) {
            $localCost = $localCosts[$day['date']] ?? BigDecimal::zero();
            $providerCost = BigDecimal::of($day['cost_usd']);
            $difference = $localCost->minus($providerCost);
            $data[] = [
                'date' => $day['date'],
                'localProviderCost' => (string) $localCost->toScale(12),
                'providerReportedCost' => (string) $providerCost->toScale(12),
                'difference' => (string) $difference->toScale(12),
            ];
        }

        $providerTotal = BigDecimal::of($usageRaw['total']['cost_usd']);
        $totalDifference = $localTotal->minus($providerTotal);
        $total = [
            'localProviderCost' => (string) $localTotal->toScale(12),
            'providerReportedCost' => (string) $providerTotal->toScale(12),
            'difference' => (string) $totalDifference->toScale(12),
        ];

        return [
            'data' => $data,
            'total' => $total,
        ];
    }

    /**
     * Group settled generations by completion day in UTC, including both boundary dates.
     * Credit spend includes ledger debits only; generations without a debit retain their provider cost.
     * Each row contains date, user_id, user_name, credit_spend, provider_cost, and profit.
     * Monetary totals are exact decimal strings calculated by PostgreSQL.
     *
     * @return Collection<int, stdClass>
     */
    public function getDailyUsage(CarbonImmutable $startDate, CarbonImmutable $endDate, ?int $userId = null): Collection
    {
        $start = $startDate->utc()->startOfDay();
        $end = $endDate->utc()->startOfDay();

        if ($start->isAfter($end)) {
            throw new InvalidArgumentException('The usage start date must not be after the end date.');
        }

        $usage = Generation::query()
            ->join('users', 'users.id', '=', 'generations.user_id')
            ->leftJoin('transactions', function (JoinClause $join): void {
                $join->on('transactions.generation_id', '=', 'generations.id')
                    ->where('transactions.amount', '<', 0);
            })
            ->whereIn('generations.status', ['succeeded', 'failed'])
            ->where('generations.completed_at', '>=', $start->toIso8601String())
            ->where('generations.completed_at', '<', $end->addDay()->toIso8601String())
            ->select(['generations.user_id', 'users.name as user_name'])
            ->selectRaw("(generations.completed_at AT TIME ZONE 'UTC')::date AS date")
            ->selectRaw('COALESCE(-SUM(transactions.amount), 0)::text AS credit_spend')
            ->selectRaw('SUM(generations.provider_cost)::text AS provider_cost')
            ->selectRaw('(COALESCE(-SUM(transactions.amount), 0) - SUM(generations.provider_cost))::text AS profit')
            ->groupBy('generations.user_id', 'users.name')
            ->groupByRaw("(generations.completed_at AT TIME ZONE 'UTC')::date")
            ->orderByDesc('date')
            ->orderBy('generations.user_id');

        if ($userId !== null) {
            $usage->where('generations.user_id', $userId);
        }

        return $usage->toBase()->get();
    }
}

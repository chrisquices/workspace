<?php

namespace App\Services;

use App\Models\Dividend;
use App\Models\LatestMarketQuote;
use App\Models\Portfolio;
use App\Models\PortfolioHolding;
use App\Models\Security;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;
use UnexpectedValueException;

class PortfolioHoldingService
{
    public function __construct(private readonly CurrencyService $currencyService) {}

    public function getPortfolioHoldings(int $userId, string $portfolioUid): array
    {
        $portfolio = Portfolio::query()
            ->select('id')
            ->where('user_id', $userId)
            ->where('uid', $portfolioUid)
            ->firstOrFail();

        $portfolioHoldings = PortfolioHolding::query()
            ->with('security:id,uid,ticker,name,color,dividend_payout_frequency')
            ->select('uid', 'security_id', 'current_shares_owned', 'current_average_price', 'current_cost_basis')
            ->where('portfolio_id', $portfolio->id)
            ->where('current_shares_owned', '>', 0)
            ->get();

        $securityIdsFromThisPortfolio = $portfolioHoldings->pluck('security_id');

        $latestMarketQuotes = LatestMarketQuote::query()
            ->select('security_id', 'close')
            ->whereIn('security_id', $securityIdsFromThisPortfolio)
            ->get()
            ->keyBy('security_id');

        $dividends = Dividend::query()
            ->select('security_id')
            ->selectRaw('SUM(amount) as annual_amount')
            ->selectRaw('(ARRAY_AGG(amount ORDER BY payment_date DESC))[1] as latest_amount')
            ->whereIn('security_id', $securityIdsFromThisPortfolio)
            ->where('payment_date', '>=', now()->subYear())
            ->where('payment_date', '<=', now())
            ->groupBy('security_id')
            ->get()
            ->keyBy('security_id');

        $totalCurrentMarketValue = 0;

        foreach ($portfolioHoldings as $portfolioHolding) {
            $latestMarketQuoteClose = (float) ($latestMarketQuotes->get($portfolioHolding->security_id)->close ?? 0);

            $totalCurrentMarketValue += $portfolioHolding->current_shares_owned * $latestMarketQuoteClose;
        }

        $secondaryCurrency = $this->currencyService->getSecondaryCurrency($userId);

        $portfolioHoldings = $portfolioHoldings->toBase()->map(function (PortfolioHolding $portfolioHolding) use ($totalCurrentMarketValue, $latestMarketQuotes, $dividends, $secondaryCurrency) {
            $latestMarketQuoteClose = ($latestMarketQuotes->get($portfolioHolding->security_id)->close ?? 0);
            $dividend = $dividends->get($portfolioHolding->security_id);
            $annualAmount = $dividend?->getAttribute('annual_amount') ?? 0;
            $latestAmount = $dividend?->getAttribute('latest_amount');

            if (! is_numeric($annualAmount) || ($latestAmount !== null && ! is_numeric($latestAmount))) {
                throw new UnexpectedValueException('Dividend amounts must be numeric.');
            }

            $security = $portfolioHolding->security;

            $uid = $portfolioHolding->uid;
            $currentSharesOwned = (float) $portfolioHolding->current_shares_owned;
            $currentAveragePrice = (float) $portfolioHolding->current_average_price;
            $currentCostBasis = (float) $portfolioHolding->current_cost_basis;
            $currentMarketValue = (float) $latestMarketQuoteClose * $currentSharesOwned;
            $currentDividendYield = (float) (($latestMarketQuoteClose > 0) ? ($annualAmount / $latestMarketQuoteClose) * 100 : 0);
            $currentMonthlyIncome = (float) $currentMarketValue * ($currentDividendYield / 100) / 12;
            $currentAnnualIncome = (float) $currentMarketValue * ($currentDividendYield / 100);
            $currentYieldOnCost = (float) (($latestAmount !== null && $currentAveragePrice > 0 && $security->dividend_payout_frequency > 0) ? (($latestAmount * $security->dividend_payout_frequency) / $currentAveragePrice) * 100 : 0);
            $percentageOfPortfolio = (float) (($totalCurrentMarketValue > 0) ? ($currentMarketValue / $totalCurrentMarketValue) * 100 : 0);

            // Secondary Currency
            $secondaryCurrencyData = null;
            if ($secondaryCurrency) {
                $multiplier = Arr::float($secondaryCurrency, 'multiplier');
                $secondaryCurrentAveragePrice = (float) $currentAveragePrice * $multiplier;
                $secondaryCurrentCostBasis = (float) $currentCostBasis * $multiplier;
                $secondaryCurrentMarketValue = (float) $currentMarketValue * $multiplier;
                $secondaryCurrentMonthlyIncome = (float) $currentMonthlyIncome * $multiplier;
                $secondaryCurrentAnnualIncome = (float) $currentAnnualIncome * $multiplier;

                $secondaryCurrencyData = [
                    'currency' => $secondaryCurrency['currency'],
                    'current_average_price' => $secondaryCurrentAveragePrice,
                    'current_cost_basis' => $secondaryCurrentCostBasis,
                    'current_market_value' => $secondaryCurrentMarketValue,
                    'current_monthly_income' => $secondaryCurrentMonthlyIncome,
                    'current_annual_income' => $secondaryCurrentAnnualIncome,
                ];
            }

            return [
                'uid' => $uid,
                'current_shares_owned' => $currentSharesOwned,
                'current_average_price' => $currentAveragePrice,
                'current_cost_basis' => $currentCostBasis,
                'current_market_value' => $currentMarketValue,
                'current_dividend_yield' => $currentDividendYield,
                'current_monthly_income' => $currentMonthlyIncome,
                'current_annual_income' => $currentAnnualIncome,
                'current_yield_on_cost' => $currentYieldOnCost,
                'percentage_of_portfolio' => $percentageOfPortfolio,
                'secondary_currency' => $secondaryCurrencyData,
                'security' => $security,
            ];
        });

        // Totals
        $totalHoldingsCount = $portfolioHoldings->count();
        $totalCurrentMarketValue = (float) $portfolioHoldings->sum('current_market_value');
        $averageCurrentYieldOnCost = (float) $portfolioHoldings->average('current_yield_on_cost');
        $totalCurrentMonthlyIncome = (float) $portfolioHoldings->sum('current_monthly_income');
        $totalCurrentAnnualIncome = (float) $portfolioHoldings->sum('current_annual_income');
        $totalCurrentDividendYield = 0.0;

        if ($totalCurrentMarketValue > 0) {
            $totalCurrentDividendYield = ($totalCurrentAnnualIncome / $totalCurrentMarketValue) * 100;
        }

        // Totals (Secondary Currency)
        $secondaryCurrencyTotals = null;

        if ($secondaryCurrency) {
            $multiplier = Arr::float($secondaryCurrency, 'multiplier');
            $secondaryTotalCurrentMarketValue = $totalCurrentMarketValue * $multiplier;
            $secondaryTotalCurrentMonthlyIncome = $totalCurrentMonthlyIncome * $multiplier;
            $secondaryTotalCurrentAnnualIncome = $totalCurrentAnnualIncome * $multiplier;

            $secondaryCurrencyTotals = [
                'currency' => $secondaryCurrency['currency'],
                'total_current_market_value' => $secondaryTotalCurrentMarketValue,
                'total_current_monthly_income' => $secondaryTotalCurrentMonthlyIncome,
                'total_current_annual_income' => $secondaryTotalCurrentAnnualIncome,
            ];
        }

        return [
            'items' => $portfolioHoldings,
            'totals' => [
                'total_holdings_count' => $totalHoldingsCount,
                'total_current_market_value' => $totalCurrentMarketValue,
                'total_current_dividend_yield' => $totalCurrentDividendYield,
                'average_current_yield_on_cost' => $averageCurrentYieldOnCost,
                'total_current_monthly_income' => $totalCurrentMonthlyIncome,
                'total_current_annual_income' => $totalCurrentAnnualIncome,
                'secondary_currency' => $secondaryCurrencyTotals,
            ],
        ];
    }

    public function getAllocations(array $portfolioHoldings): array
    {
        $items = $portfolioHoldings['items'];

        if (! is_iterable($items)) {
            throw new InvalidArgumentException('Portfolio holdings must be iterable.');
        }

        $holdings = collect($items);
        $totals = $portfolioHoldings['totals'];

        $totalCurrentMarketValue = Arr::float($totals, 'total_current_market_value');
        $totalCurrentAnnualIncome = Arr::float($totals, 'total_current_annual_income');

        $allocations = $holdings
            ->map(function ($holding) use ($totalCurrentMarketValue, $totalCurrentAnnualIncome): array {

                $value = Arr::float($holding, 'current_market_value');
                $valuePercentage = (float) ($totalCurrentMarketValue > 0 ? ($value / $totalCurrentMarketValue) * 100 : 0);
                $income = Arr::float($holding, 'current_annual_income');
                $incomePercentage = (float) ($totalCurrentAnnualIncome > 0 ? ($income / $totalCurrentAnnualIncome) * 100 : 0);

                $secondaryCurrencyData = null;
                if ($holding['secondary_currency'] !== null) {
                    $secondaryValue = Arr::float($holding, 'secondary_currency.current_market_value');
                    $secondaryIncome = Arr::float($holding, 'secondary_currency.current_annual_income');

                    $secondaryCurrencyData = [
                        'currency' => $holding['secondary_currency']['currency'],
                        'value' => $secondaryValue,
                        'income' => $secondaryIncome,
                    ];
                }

                return [
                    'value' => $value,
                    'value_percentage' => $valuePercentage,
                    'income' => $income,
                    'income_percentage' => $incomePercentage,
                    'secondary_currency' => $secondaryCurrencyData,
                    'security' => $holding['security'],
                ];
            })
            ->sortByDesc('value')
            ->values();

        // Totals
        $totalHoldingsCount = $allocations->count();
        $totalValue = (float) $allocations->sum('value');
        $totalIncome = (float) $allocations->sum('income');

        $secondaryCurrencyTotals = null;

        if ($totals['secondary_currency'] !== null) {
            $secondaryTotalValue = Arr::float($totals, 'secondary_currency.total_current_market_value');
            $secondaryTotalIncome = Arr::float($totals, 'secondary_currency.total_current_annual_income');

            $secondaryCurrencyTotals = [
                'currency' => $totals['secondary_currency']['currency'],
                'total_value' => $secondaryTotalValue,
                'total_income' => $secondaryTotalIncome,
            ];
        }

        return [
            'items' => $allocations,
            'totals' => [
                'total_holdings_count' => $totalHoldingsCount,
                'total_value' => $totalValue,
                'total_income' => $totalIncome,
                'secondary_currency' => $secondaryCurrencyTotals,
            ],
        ];
    }

    public function update(int $userId, string $portfolioUid, array $portfolioHoldings): void
    {
        DB::transaction(function () use ($userId, $portfolioUid, $portfolioHoldings) {
            $portfolio = Portfolio::query()
                ->select('id')
                ->where('user_id', $userId)
                ->where('uid', $portfolioUid)
                ->where('mode', 'simple')
                ->firstOrFail();

            $securityUids = collect($portfolioHoldings)->pluck('securityUid');

            $securities = Security::query()
                ->select('id', 'uid')
                ->whereIn('uid', $securityUids)
                ->get()
                ->keyBy('uid');

            $existingPortfolioHoldings = PortfolioHolding::query()
                ->select('id', 'uid', 'security_id')
                ->where('portfolio_id', $portfolio->id)
                ->get()
                ->keyBy('security_id');

            $retainedSecurityIds = [];

            foreach ($portfolioHoldings as $portfolioHoldingData) {
                if (! is_array($portfolioHoldingData)) {
                    throw new InvalidArgumentException('Each portfolio holding must be an array.');
                }

                $security = $securities->get($portfolioHoldingData['securityUid']);

                if ($security === null) {
                    throw (new ModelNotFoundException)->setModel(Security::class);
                }

                $shares = $portfolioHoldingData['shares'];
                $averagePrice = $portfolioHoldingData['averagePrice'];

                if (! is_numeric($shares) || ! is_numeric($averagePrice)) {
                    throw new InvalidArgumentException('Shares and average price must be numeric.');
                }

                $shares = (float) $shares;
                $averagePrice = (float) $averagePrice;
                $currentCostBasis = ($shares * $averagePrice) * -1;

                $portfolioHolding = $existingPortfolioHoldings->get($security->id);

                if ($portfolioHolding === null) {
                    $portfolioHolding = new PortfolioHolding;
                    $portfolioHolding->uid = Str::uuid()->toString();
                    $portfolioHolding->portfolio()->associate($portfolio);
                    $portfolioHolding->security()->associate($security);
                }

                $portfolioHolding->current_shares_owned = $shares;
                $portfolioHolding->current_average_price = $averagePrice;
                $portfolioHolding->current_cost_basis = $currentCostBasis;
                $portfolioHolding->save();

                $retainedSecurityIds[] = $security->id;
            }

            PortfolioHolding::query()
                ->where('portfolio_id', $portfolio->id)
                ->whereNotIn('security_id', $retainedSecurityIds)
                ->delete();
        });
    }

    public function deletePortfolioHoldingsWithZeroTransactions(int $userId): int
    {
        return PortfolioHolding::query()
            ->whereHas('portfolio', function ($query) use ($userId) {
                $query
                    ->where('user_id', $userId)
                    ->where('mode', 'advanced');
            })
            ->whereNotExists(function (Builder $query) {
                $query->selectRaw('1')
                    ->from('transactions')
                    ->whereColumn('transactions.portfolio_id', 'portfolio_holdings.portfolio_id')
                    ->whereColumn('transactions.security_id', 'portfolio_holdings.security_id');
            })
            ->toBase()
            ->delete();
    }
}

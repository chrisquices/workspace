<?php

namespace App\Services;

use App\Helpers\CashMovementHelper;
use App\Models\CashMovement;
use App\Models\Dividend;
use App\Models\DividendReceived;
use App\Models\Portfolio;
use App\Models\PortfolioHolding;
use App\Models\PortfolioMetric;
use App\Models\Security;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection as SupportCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PortfolioService
{
    public function __construct(private readonly PortfolioHoldingService $portfolioHoldingService) {}

    public function getPortfolio(?int $userId = null, ?int $portfolioId = null, ?string $portfolioUid = null, ?bool $isDefault = null): Portfolio
    {
        return Portfolio::query()
            ->select('id', 'uid', 'name', 'mode', 'is_default', 'is_public', 'is_import_only')
            ->when($userId !== null, function ($query) use ($userId) {
                $query->where('user_id', $userId);
            })
            ->when($portfolioId !== null, function ($query) use ($portfolioId) {
                $query->where('id', $portfolioId);
            })
            ->when($portfolioUid !== null, function ($query) use ($portfolioUid) {
                $query->where('uid', $portfolioUid);
            })
            ->when($isDefault !== null, function ($query) use ($isDefault) {
                $query->where('is_default', $isDefault);
            })
            ->firstOrFail();
    }

    public function getDefaultPortfolio(int $userId): ?Portfolio
    {
        return Portfolio::query()
            ->select('uid')
            ->where('user_id', $userId)
            ->where('is_default', true)
            ->first();
    }

    public function getPortfolios(int $userId): Collection
    {
        return Portfolio::query()
            ->select('id', 'uid', 'name', 'mode', 'is_default', 'is_public')
            ->where('user_id', $userId)
            ->orderBy('name')
            ->get();
    }

    public function store(int $userId, string $name, string $mode): string
    {
        return DB::transaction(function () use ($userId, $name, $mode) {
            do {
                $publicReferenceCode = Str::lower(Str::random(6));
            } while (Portfolio::where('public_reference_code', $publicReferenceCode)->exists());

            $portfolio = Portfolio::create([
                'uid' => Str::uuid()->toString(),
                'user_id' => $userId,
                'name' => $name,
                'mode' => $mode,
                'public_reference_code' => $publicReferenceCode,
                'is_default' => false,
                'is_public' => false,
                'is_import_only' => false,
                'is_included_in_calendar' => true,
            ]);

            PortfolioMetric::create([
                'portfolio_id' => $portfolio->id,
                'current_cash_available' => 0,
                'current_market_value' => 0,
                'current_total_value' => 0,
                'current_gain_loss_in_dollar' => 0,
                'current_gain_loss_in_percentage' => 0,
                'current_holdings_count' => 0,
                'current_dividend_yield' => 0,
                'current_monthly_income' => 0,
                'current_annual_income' => 0,
            ]);

            $this->ensureDefaultPortfolioExists($userId);

            return $portfolio->uid;
        });
    }

    public function update(int $userId, string $portfolioUid, string $name, bool $isPublic, bool $isDefault): void
    {
        DB::transaction(function () use ($userId, $portfolioUid, $name, $isPublic, $isDefault) {
            $portfolio = $this->getPortfolio(userId: $userId, portfolioUid: $portfolioUid);

            $portfolio->update([
                'name' => $name,
                'is_public' => $isPublic,
            ]);

            if ($isDefault) {
                Portfolio::query()
                    ->where('user_id', $userId)
                    ->whereKeyNot($portfolio->id)
                    ->update([
                        'is_default' => false,
                    ]);

                $portfolio->update([
                    'is_default' => true,
                ]);
            }
        });
    }

    public function reset(int $userId, string $portfolioUid): void
    {
        DB::transaction(function () use ($userId, $portfolioUid) {
            $portfolio = $this->getPortfolio(userId: $userId, portfolioUid: $portfolioUid);

            CashMovement::where('portfolio_id', $portfolio->id)->delete();
            DividendReceived::where('portfolio_id', $portfolio->id)->delete();
            Transaction::where('portfolio_id', $portfolio->id)->delete();
            PortfolioHolding::where('portfolio_id', $portfolio->id)->delete();

            $portfolioMetric = PortfolioMetric::query()
                ->select('id')
                ->where('portfolio_id', $portfolio->id)
                ->firstOrFail();

            $portfolioMetric->update([
                'current_cash_available' => 0,
                'current_market_value' => 0,
                'current_total_value' => 0,
                'current_gain_loss_in_dollar' => 0,
                'current_gain_loss_in_percentage' => 0,
                'current_holdings_count' => 0,
                'current_dividend_yield' => 0,
                'current_monthly_income' => 0,
                'current_annual_income' => 0,
            ]);
        });
    }

    public function delete(int $userId, string $portfolioUid): void
    {
        DB::transaction(function () use ($userId, $portfolioUid) {
            $portfolio = $this->getPortfolio(userId: $userId, portfolioUid: $portfolioUid);

            CashMovement::where('portfolio_id', $portfolio->id)->delete();
            DividendReceived::where('portfolio_id', $portfolio->id)->delete();
            Transaction::where('portfolio_id', $portfolio->id)->delete();
            PortfolioHolding::where('portfolio_id', $portfolio->id)->delete();
            PortfolioMetric::where('portfolio_id', $portfolio->id)->delete();

            $portfolio->delete();

            $this->ensureDefaultPortfolioExists($userId);
        });
    }

    private function ensureDefaultPortfolioExists(int $userId): void
    {
        $portfolios = $this->getPortfolios(userId: $userId);

        if ($portfolios->contains('is_default', true)) {
            return;
        }

        $portfolios->sortBy('id')->first()?->update([
            'is_default' => true,
        ]);
    }

    public function importHoldingsFromSchwab(int $userId, string $portfolioUid, UploadedFile $csvFile): void // TODO refactor
    {
        $portfolio = $this->getPortfolio(userId: $userId, portfolioUid: $portfolioUid);

        // Store CSV File
        $csvFile->storeAs('imports/schwab', $csvFile->getClientOriginalName(), 'local');
        $csvPath = $csvFile->getRealPath();

        if (! file_exists($csvPath) || ! is_readable($csvPath)) {
            throw new \Exception('CSV file is missing or unreadable.');
        }

        DB::beginTransaction();

        try {

            // Reset portfolio before starting
            $this->reset($userId, $portfolioUid);

            $handle = fopen($csvPath, 'r');

            if ($handle === false) {
                throw new \RuntimeException('Unable to open the CSV file.');
            }

            $header = fgetcsv($handle);

            if ($header === false) {
                fclose($handle);

                throw new \RuntimeException('The CSV file does not contain a header row.');
            }

            $header = array_map('strval', $header);
            $rows = [];

            while (($row = fgetcsv($handle)) !== false) {
                if (count($row) !== count($header)) {
                    fclose($handle);

                    throw new \RuntimeException('A CSV row does not match the header column count.');
                }

                $rows[] = array_combine($header, $row);
            }

            fclose($handle);

            $symbols = collect($rows)
                ->map(function ($record) {
                    return strtoupper(trim($record['Symbol'] ?? ''));
                })
                ->filter()
                ->unique()
                ->values();

            $securities = Security::query()
                ->select('id', 'ticker')
                ->whereIn('ticker', $symbols)
                ->get()
                ->keyBy('ticker');

            // Process oldest to newest
            $currentTrueOrder = 1;

            foreach (array_reverse($rows) as $record) {

                // === Date handling (Schwab-specific quirks) ===
                $rawDate = trim($record['Date'] ?? '');
                preg_match_all('/\d{2}\/\d{2}\/\d{4}/', $rawDate, $matches);
                $date = count($matches[0]) > 0
                    ? Carbon::createFromFormat('m/d/Y', end($matches[0]))?->toDateString()
                    : null;

                if (! $date) {
                    continue; // Skip rows without a valid date
                }

                // === Parse & normalize fields ===
                $normalizeMoney = function (string|int $value): float {
                    return (float) str_replace(['$', ','], '', (string) ($value ?: 0));
                };

                $action = strtolower(trim($record['Action'] ?? ''));
                $symbol = strtoupper(trim($record['Symbol'] ?? ''));
                $description = trim($record['Description'] ?? '');
                $quantity = isset($record['Quantity']) ? (float) str_replace(',', '', $record['Quantity']) : 0;
                $price = $normalizeMoney($record['Price'] ?? 0);
                $fees = $normalizeMoney($record['Fees & Comm'] ?? 0);
                $amount = $normalizeMoney($record['Amount'] ?? 0);

                if (in_array($action, ['buy', 'reinvest shares'])) {
                    $amount = -abs($amount);
                }

                $security = $securities->get($symbol);

                $transactionId = null;

                // === Transactions ===
                if (in_array($action, ['buy', 'sell', 'reinvest shares'])) {
                    $transactionType = $action === 'reinvest shares' ? 'buy_drip' : $action;

                    $total = ($quantity * $price) + $fees;

                    if (in_array($transactionType, ['buy', 'buy_drip'])) {
                        $total *= -1;
                    }

                    $transaction = Transaction::create([
                        'uid' => Str::uuid()->toString(),
                        'portfolio_id' => $portfolio->id,
                        'security_id' => $security?->id,
                        'true_order' => $currentTrueOrder,
                        'type' => $transactionType,
                        'shares' => $quantity,
                        'price' => $price,
                        'fees_and_commissions' => $fees,
                        'total' => $total,
                        'trade_value' => $quantity * $price,
                        'trade_date' => $date,
                        'current_shares_at_this_point_in_time' => 0, // the recalculate method will take care of this
                        'is_imported' => true,
                    ]);

                    $transactionId = $transaction->id;

                    CashMovement::create([
                        'uid' => Str::uuid()->toString(),
                        'portfolio_id' => $portfolio->id,
                        'transaction_id' => $transactionId,
                        'type' => CashMovementHelper::matchType($transactionType),
                        'amount' => $amount,
                        'description' => $description,
                        'date' => $date,
                        'is_imported' => true,
                    ]);
                } // === Standalone cash movement ===
                else {
                    CashMovement::create([
                        'uid' => Str::uuid()->toString(),
                        'portfolio_id' => $portfolio->id,
                        'transaction_id' => null,
                        'type' => CashMovementHelper::matchType($action),
                        'amount' => $amount,
                        'description' => $description,
                        'date' => $date,
                        'is_imported' => true,
                    ]);
                }

                $currentTrueOrder++;
            }

            $this->recalculate(userId: $userId, portfolioUid: $portfolio->uid);

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();
            throw $e;
        }
    }

    public function recalculate(int $userId, string $portfolioUid): void // TODO refactor
    {
        $portfolio = $this->getPortfolio(userId: $userId, portfolioUid: $portfolioUid);
        $securities = Security::query()
            ->select('id')
            ->whereIn('id', Transaction::query()
                ->select('security_id')
                ->where('portfolio_id', $portfolio->id)
                ->whereNotNull('security_id')
                ->distinct())
            ->get();

        foreach ($securities as $security) {
            $transactions = Transaction::query()
                ->select('id', 'type', 'shares', 'price', 'trade_date', 'batch', 'order')
                ->where('portfolio_id', $portfolio->id)
                ->where('security_id', $security->id)
                ->orderByRaw('DATE(trade_date) ASC')
                ->orderByRaw("CASE WHEN type IN ('buy', 'buy_drip') THEN 0 ELSE 1 END")
                ->orderBy('id')
                ->get();

            $batch = 1;
            $order = 1;
            $currentSharesOwned = 0;
            $currentCostBasis = 0; // use this

            foreach ($transactions as $transaction) {

                if (! $portfolio->is_import_only) {
                    $transaction->batch = $batch;
                    $transaction->order = $order++;
                }

                $transaction->gain_loss_in_dollar = null;
                $transaction->gain_loss_in_percentage = null;

                if (in_array($transaction->type, ['buy', 'buy_drip'])) {
                    $currentSharesOwned += $transaction->shares;
                    $currentCostBasis += $transaction->shares * $transaction->price;
                    $transaction->has_exited = false;
                }

                if ($transaction->type === 'sell') {
                    $currentSharesOwned -= $transaction->shares;

                    $transaction->has_exited = $currentSharesOwned <= 0;

                    if ($transaction->has_exited) {
                        $batch++;
                        $order = 0;
                    }

                    // === Begin FIFO Gain/Loss Calculation ===

                    $sharesToSell = $transaction->shares;
                    $gainLossInDollar = 0;
                    $totalCostBasis = 0;

                    $previousBuys = $transactions->filter(function ($tx) use ($transaction) {
                        return in_array($tx->type, ['buy', 'buy_drip'])
                            && $tx->batch === $transaction->batch
                            && $tx->order <= $transaction->order;
                    });

                    $previousSells = $transactions->filter(function ($tx) use ($transaction) {
                        return $tx->type === 'sell'
                            && $tx->batch === $transaction->batch
                            && $tx->order < $transaction->order;
                    });

                    $consumedShares = collect();

                    $previousSells->each(function ($sellTx) use ($previousBuys, &$consumedShares) {
                        $remaining = $sellTx->shares;

                        foreach ($previousBuys as $buyTx) {
                            $used = Arr::float($consumedShares, $buyTx->id, 0.0);
                            $available = $buyTx->shares - $used;

                            if ($available <= 0) {
                                continue;
                            }

                            $matched = min($available, $remaining);
                            $consumedShares->put($buyTx->id, $used + $matched);

                            $remaining -= $matched;
                            if ($remaining <= 0) {
                                break;
                            }
                        }
                    });

                    foreach ($previousBuys as $buyTx) {
                        $used = Arr::float($consumedShares, $buyTx->id, 0.0);
                        $available = $buyTx->shares - $used;

                        if ($available <= 0) {
                            continue;
                        }

                        $matched = min($available, $sharesToSell);
                        $cost = $matched * $buyTx->price;
                        $proceeds = $matched * $transaction->price;

                        $gainLossInDollar += $proceeds - $cost;
                        $totalCostBasis += $cost;

                        $consumedShares->put($buyTx->id, $used + $matched);
                        $sharesToSell -= $matched;

                        if ($sharesToSell <= 0) {
                            break;
                        }
                    }

                    $transaction->gain_loss_in_dollar = round($gainLossInDollar, 2);
                    $transaction->gain_loss_in_percentage = $totalCostBasis > 0
                        ? round(($gainLossInDollar / $totalCostBasis) * 100, 2)
                        : null;

                    // ⚠️ Subtract cost from current cost basis
                    $currentCostBasis -= $totalCostBasis;
                }

                $transaction->current_shares_at_this_point_in_time = $currentSharesOwned;

                $transaction->save();
            }

            // Insert or Update portfolio_holdings
            $portfolioHolding = PortfolioHolding::firstOrNew([
                'portfolio_id' => $portfolio->id,
                'security_id' => $security->id,
            ]);

            if (! $portfolioHolding->exists) {
                $portfolioHolding->uid = Str::uuid()->toString();
            }

            $portfolioHolding->current_shares_owned = $currentSharesOwned;
            $portfolioHolding->current_average_price = round(($currentSharesOwned > 0) ? $currentCostBasis / $currentSharesOwned : 0, 5);
            $portfolioHolding->current_cost_basis = round($currentCostBasis, 2) * -1;
            $portfolioHolding->save();

            // Update Dividends Received
            $existingDividendsReceived = DividendReceived::query()
                ->where('portfolio_id', $portfolio->id)
                ->where('security_id', $security->id)
                ->pluck('id');

            // ------------------------------------------------------------------------------------------------------------------------------------
            CashMovement::whereIn('dividend_received_id', $existingDividendsReceived)->delete(); // Delete first, we'll regenerate them immediately
            DividendReceived::whereIn('id', $existingDividendsReceived)->delete(); // Delete first, we'll regenerate them immediately
            // ------------------------------------------------------------------------------------------------------------------------------------

            $firstTransactionEver = Carbon::parse($transactions->firstOrFail()->trade_date)->addDays(1); // Add 1 day since the settlement takes 1 day (T+1)
            $today = Carbon::now()->format('Y-m-d');

            $dividends = Dividend::query()
                ->select('id', 'ex_dividend_date', 'payment_date', 'amount')
                ->where('security_id', $security->id)
                ->where('ex_dividend_date', '>=', $firstTransactionEver)
                ->where('payment_date', '<=', $today)
                ->orderBy('record_date')
                ->get();

            foreach ($dividends as $dividend) {
                $exDateTransaction = $transactions
                    ->where('trade_date', '<', $dividend->ex_dividend_date)
                    ->sortBy('trade_date')
                    ->reverse()
                    ->firstWhere('trade_date', '<', $dividend->ex_dividend_date);

                if ($exDateTransaction) {
                    $currentSharesAtThisPointInTime = $exDateTransaction->current_shares_at_this_point_in_time;

                    if ($currentSharesAtThisPointInTime > 0) {
                        $newDividendReceived = DividendReceived::create([
                            'portfolio_id' => $portfolio->id,
                            'security_id' => $security->id,
                            'dividend_id' => $dividend->id,
                            'shares' => $currentSharesAtThisPointInTime,
                            'dividend_amount' => $dividend->amount,
                            'total' => $currentSharesAtThisPointInTime * $dividend->amount,
                            'date' => $dividend->payment_date,
                        ]);
                    }
                }
            }

        }

        // Update portfolio_metrics
        $portfolioHoldings = $this->portfolioHoldingService->getPortfolioHoldings(userId: $userId, portfolioUid: $portfolioUid);

        $currentCashAvailable = (float) CashMovement::query()
            ->where('portfolio_id', $portfolio->id)
            ->sum('amount');

        $currentHoldingsCount = Arr::integer($portfolioHoldings, 'totals.total_holdings_count');
        $currentMarketValue = Arr::float($portfolioHoldings, 'totals.total_current_market_value');
        $currentTotalValue = $currentMarketValue + $currentCashAvailable;
        $portfolioHoldingItems = $portfolioHoldings['items'];

        if (! $portfolioHoldingItems instanceof SupportCollection) {
            throw new \UnexpectedValueException('Portfolio holding items must be a collection.');
        }

        $currentCostBasis = $portfolioHoldingItems->sum('current_cost_basis');

        if (! is_numeric($currentCostBasis)) {
            throw new \UnexpectedValueException('Portfolio cost basis must be numeric.');
        }

        $currentCostBasis = (float) $currentCostBasis;
        $currentCostBasis *= -1;
        $currentGainLossInDollar = $currentMarketValue - $currentCostBasis;
        $currentGainLossInPercentage = 0.0;
        $currentDividendYield = Arr::float($portfolioHoldings, 'totals.total_current_dividend_yield');
        $currentMonthlyIncome = Arr::float($portfolioHoldings, 'totals.total_current_monthly_income');
        $currentAnnualIncome = Arr::float($portfolioHoldings, 'totals.total_current_annual_income');

        if ($currentCostBasis !== 0.0) {
            $currentGainLossInPercentage = ($currentGainLossInDollar / $currentCostBasis) * 100;
        }

        PortfolioMetric::updateOrCreate([
            'portfolio_id' => $portfolio->id,
        ], [
            'current_cash_available' => $currentCashAvailable,
            'current_market_value' => $currentMarketValue,
            'current_total_value' => $currentTotalValue,
            'current_gain_loss_in_dollar' => $currentGainLossInDollar,
            'current_gain_loss_in_percentage' => $currentGainLossInPercentage,
            'current_holdings_count' => $currentHoldingsCount,
            'current_dividend_yield' => $currentDividendYield,
            'current_monthly_income' => $currentMonthlyIncome,
            'current_annual_income' => $currentAnnualIncome,
        ]);
    }
}

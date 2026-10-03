<?php

namespace App\Services;

use App\Exceptions\InvalidTransactionException;
use App\Models\CashMovement;
use App\Models\Portfolio;
use App\Models\PortfolioHolding;
use App\Models\Security;
use App\Models\Transaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class TransactionService
{
    public function store(int $portfolioId, int $securityId, string $type, float $shares, float $price, ?float $feesAndCommissions, string $tradeDate, ?string $note): Transaction
    {

        // Trade Value
        $tradeValue = $shares * $price;

        // Total
        $total = ($shares * $price) + $feesAndCommissions;

        if (in_array($type, ['buy', 'buy_drip'])) {
            $total *= -1;
        }

        try {
            DB::beginTransaction();

            $transaction = Transaction::create([
                'uid' => Str::uuid()->toString(),
                'portfolio_id' => $portfolioId,
                'security_id' => $securityId,
                'type' => $type, // buy or sell
                'shares' => $shares,
                'price' => $price,
                'fees_and_commissions' => $feesAndCommissions ?? 0,
                'total' => $total,
                'trade_value' => $tradeValue,
                'note' => $note,
                'trade_date' => $tradeDate,
                'is_imported' => false,
            ]);

            // Create cash_movement records
            $security = Security::findOrFail($transaction->security_id);

            if ($type === 'buy' || $type === 'buy_drip') {
                CashMovement::create([ // TODO replace all Cash Movement creations with a store() from cashMovementService.php
                    'uid' => Str::uuid()->toString(),
                    'portfolio_id' => $portfolioId,
                    'transaction_id' => $transaction->id,
                    'type' => 'security_buy',
                    'amount' => $transaction->total,
                    'description' => "$security->ticker $security->name",
                    'date' => $transaction->trade_date,
                    'is_imported' => false,
                ]);
            }

            if ($type === 'sell') {
                CashMovement::create([
                    'uid' => Str::uuid()->toString(),
                    'portfolio_id' => $portfolioId,
                    'transaction_id' => $transaction->id,
                    'type' => 'security_sell',
                    'amount' => $transaction->total,
                    'description' => "$security->ticker $security->name",
                    'date' => $transaction->trade_date,
                    'is_imported' => false,
                ]);
            }

            $portfolio = Portfolio::findOrFail($portfolioId);

            app(PortfolioService::class)->recalculate(userId: $portfolio->user_id, portfolioUid: $portfolio->uid);

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();

            throw $e;
        }

        return $transaction;
    }

    public function update(int $transactionId, string $type, float $shares, float $price, ?float $feesAndCommissions, string $tradeDate, ?string $note): Transaction
    {
        $transaction = Transaction::findOrFail($transactionId);
        $portfolio = Portfolio::findOrFail($transaction->portfolio_id);
        $security = Security::findOrFail($transaction->security_id);

        // Trade Value
        $tradeValue = $shares * $price;

        // Total
        $total = ($shares * $price) + $feesAndCommissions;

        if (in_array($type, ['buy', 'buy_drip'])) {
            $total *= -1;
        }

        try {
            DB::beginTransaction();

            $transaction->update([
                'type' => $type, // buy, buy_drip or sell
                'shares' => $shares,
                'price' => $price,
                'fees_and_commissions' => $feesAndCommissions ?? 0,
                'total' => $total,
                'trade_value' => $tradeValue,
                'note' => $note,
                'trade_date' => $tradeDate,
            ]);

            // Update cash_movement records
            $relatedCashMovement = CashMovement::where('transaction_id', $transaction->id)->first();

            if ($relatedCashMovement) {

                $cashMovementType = 'unknown';

                if ($type === 'buy' || $type === 'buy_drip') {
                    $cashMovementType = 'security_buy';
                }
                if ($type === 'sell' || $type === 'sell_drip') {
                    $cashMovementType = 'security_sell';
                }

                $relatedCashMovement->update([
                    'type' => $cashMovementType,
                    'amount' => $transaction->total,
                    'date' => $transaction->trade_date,
                ]);
            }

            app(PortfolioService::class)->recalculate(userId: $portfolio->user_id, portfolioUid: $portfolio->uid);

            $portfolioHolding = PortfolioHolding::query()
                ->where('portfolio_id', $portfolio->id)
                ->where('security_id', $security->id)
                ->first();

            if ($portfolioHolding && $portfolioHolding->current_shares_owned < 0) {
                throw new InvalidTransactionException('Error: Results in negative shares');
            }

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();

            throw $e;
        }

        return $transaction;
    }

    public function delete(int $transactionId): void
    {
        $transaction = Transaction::findOrFail($transactionId);
        $portfolio = Portfolio::findOrFail($transaction->portfolio_id);
        $security = Security::findOrFail($transaction->security_id);

        try {
            DB::beginTransaction();

            $cashMovement = CashMovement::where('transaction_id', $transaction->id)->first();
            $cashMovement?->delete();

            $transaction->delete();

            app(PortfolioService::class)->recalculate(userId: $portfolio->user_id, portfolioUid: $portfolio->uid);

            $portfolioHolding = PortfolioHolding::query()
                ->where('portfolio_id', $portfolio->id)
                ->where('security_id', $security->id)
                ->first();

            if ($portfolioHolding && $portfolioHolding->current_shares_owned < 0) {
                throw new InvalidTransactionException('Error: Results in negative shares');
            }

            app(PortfolioHoldingService::class)->deletePortfolioHoldingsWithZeroTransactions(userId: $portfolio->user_id);

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();

            throw $e;
        }
    }
}

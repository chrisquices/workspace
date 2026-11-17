<?php

namespace App\Services;

use App\Models\Generation;
use App\Models\Transaction;
use App\Models\User;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use LogicException;

class TransactionService
{

    {
        $balance = Transaction::query()
            ->where('user_id', $userId)
            ->sum('amount');

        if (is_float($balance)) {
            throw new LogicException('Credit balances must use exact decimal values.');
        }

        return (string) BigDecimal::of($balance)->toScale(12);
    }

    public function getSpendableBalance(int $userId): string
    {
        $reservedAmount = Generation::query()
            ->where('user_id', $userId)
            ->whereIn('status', ['pending', 'queued', 'processing'])
            ->sum('reserved_amount');

        if (is_float($reservedAmount)) {
            throw new LogicException('Reserved amounts must use exact decimal values.');
        }

        $totalBalanceRaw = $this->getTotalBalance($userId);

        return (string) BigDecimal::of($totalBalanceRaw)->minus($reservedAmount)->toScale(12);
    }

    public function ensureCanGenerate(int $userId, string $estimatedCost): void
    {
        $spendableBalanceRaw = $this->getSpendableBalance($userId);

        if (BigDecimal::of($spendableBalanceRaw)->isLessThan($estimatedCost)) {
            throw ValidationException::withMessages([
                'submissionKey' => 'Insufficient credits.',
            ]);
        }
    }

    public function store(int $userId, string $transactionKey): void
    {
        DB::transaction(function () use ($userId, $transactionKey): void {
            User::query()
                ->whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();

            $transaction = Transaction::query()
                ->firstOrCreate([
                    'uuid' => $transactionKey,
                ], [
                    'user_id' => $userId,
                    'amount' => '10',
                ]);

            if ($transaction->user_id !== $userId || $transaction->generation_id !== null || ! BigDecimal::of($transaction->amount)->isEqualTo('10')) {
                throw ValidationException::withMessages([
                    'transactionKey' => 'We couldn’t complete your purchase. Please refresh the page and try again.',
                ]);
            }
        });
    }
}

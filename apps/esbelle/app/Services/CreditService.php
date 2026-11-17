<?php

namespace App\Services;

use App\Models\CreditAccount;
use App\Models\Generation;
use App\Models\GenerationReservation;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use LogicException;

class CreditService
{
    public function reserveForGeneration(int $userId, int $generationId, string $amount): void
    {
        $amount = (string) BigDecimal::of($amount)->toScale(12);

        if (BigDecimal::of($amount)->isNegative()) {
            throw new InvalidArgumentException('A credit reservation cannot be negative.');
        }

        DB::transaction(function () use ($userId, $generationId, $amount): void {
            Generation::query()
                ->where('user_id', $userId)
                ->findOrFail($generationId);
            CreditAccount::query()
                ->firstOrCreate([
                    'user_id' => $userId,
                ], [
                    'balance' => '0',
                    'reserved_amount' => '0',
                ]);
            $account = CreditAccount::query()
                ->where('user_id', $userId)
                ->lockForUpdate()
                ->firstOrFail();
            $reservation = GenerationReservation::query()
                ->where('generation_id', $generationId)
                ->first();

            if ($reservation !== null) {
                if ($reservation->user_id !== $userId || ! BigDecimal::of($reservation->amount)->isEqualTo($amount)) {
                    throw new LogicException('The generation already has a different credit reservation.');
                }

                return;
            }

            $available = BigDecimal::of($account->balance)->minus($account->reserved_amount);
            if ($available->isLessThan($amount)) {
                throw ValidationException::withMessages([
                    'submission_key' => 'You don’t have enough credits for this image.',
                ]);
            }

            $account->update([
                'reserved_amount' => (string) BigDecimal::of($account->reserved_amount)->plus($amount),
            ]);
            GenerationReservation::query()
                ->create([
                    'generation_id' => $generationId,
                    'user_id' => $userId,
                    'amount' => $amount,
                    'status' => 'held',
                ]);
        });
    }

    public function releaseForGeneration(int $userId, int $generationId): void
    {
        DB::transaction(function () use ($userId, $generationId): void {
            $account = CreditAccount::query()
                ->where('user_id', $userId)
                ->lockForUpdate()
                ->firstOrFail();
            $reservation = GenerationReservation::query()
                ->where('user_id', $userId)
                ->where('generation_id', $generationId)
                ->lockForUpdate()
                ->first();

            if ($reservation === null || $reservation->status !== 'held') {
                return;
            }

            $account->update([
                'reserved_amount' => (string) BigDecimal::of($account->reserved_amount)->minus($reservation->amount),
            ]);
            $reservation->update([
                'status' => 'released',
                'settled_at' => now(),
            ]);
        });
    }
}

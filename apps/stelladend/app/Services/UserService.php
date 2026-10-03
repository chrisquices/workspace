<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class UserService
{
    public function getUser(): User
    {
        return User::query()
            ->select('id', 'email')
            ->where('id', Auth::id())
            ->firstOrFail();
    }

    public function register(array $data): User // TODO needs a request
    {
        $user = User::create([
            'email' => $data['email'],
            'password' => Hash::make(Arr::string($data, 'password')),
        ]);

        return $user;
    }

    public function resetPassword(User $user, string $password): void // TODO needs a request
    {
        $hashedPassword = Hash::make($password);
        $rememberToken = Str::random(60);

        $user->forceFill([
            'password' => $hashedPassword,
        ]);

        $user->setRememberToken($rememberToken);
        $user->save();

        event(new PasswordReset($user));
    }

    public function updateEmail(int $userId, array $data): void
    {
        $user = User::findOrFail($userId);

        $email = $data['email'];
        $emailChanged = $user->email !== $email;

        if ($emailChanged) {
            $user->forceFill([
                'email' => $email,
                'email_verified_at' => null,
            ]);

            $user->save();
            $user->sendEmailVerificationNotification();
        }
    }

    public function updatePassword(int $userId, array $data): void
    {
        $user = User::findOrFail($userId);

        $user->update([
            'password' => Hash::make(Arr::string($data, 'password')),
        ]);
    }

    public function delete(int $userId, Request $request): void
    {
        $user = User::findOrFail($userId);

        Auth::logout();

        DB::transaction(function () use ($user): void {
            $portfolioIds = DB::table('portfolios')
                ->where('user_id', $user->id)
                ->pluck('id');

            DB::table('cash_movements')
                ->whereIn('portfolio_id', $portfolioIds)
                ->delete();

            DB::table('portfolio_holdings')
                ->whereIn('portfolio_id', $portfolioIds)
                ->delete();

            DB::table('portfolio_metrics')
                ->whereIn('portfolio_id', $portfolioIds)
                ->delete();

            DB::table('dividends_received')
                ->whereIn('portfolio_id', $portfolioIds)
                ->delete();

            DB::table('transactions')
                ->whereIn('portfolio_id', $portfolioIds)
                ->delete();

            DB::table('portfolios')
                ->where('user_id', $user->id)
                ->delete();

            DB::table('accounts')
                ->where('user_id', $user->id)
                ->delete();

            DB::table('preferences')
                ->where('user_id', $user->id)
                ->delete();

            DB::table('feedback')
                ->where('user_id', $user->id)
                ->delete();

            $user->delete();
        });

        $request->session()->invalidate();
        $request->session()->regenerateToken();
    }
}

<?php

namespace App\Http\Middleware;

use App\Http\Resources\CurrencyResource;
use App\Services\CurrencyService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function __construct(private readonly CurrencyService $currencyService) {}

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {

        // Shared
        $shared = parent::share($request);

        // Name
        $name = config('app.name');

        // Default Currency
        $primaryCurrencyRaw = $this->currencyService->getPrimaryCurrency();
        $primaryCurrency = CurrencyResource::make($primaryCurrencyRaw)->resolve();

        // Flash
        $success = function () use ($request) {
            return $request->session()->get('success');
        };
        $error = function () use ($request) {
            return $request->session()->get('error');
        };

        // Auth & User
        $user = $request->user();
        $authUser = $user
            ? [
                'email' => $user->email,
            ]
            : null;

        $preferences = [
            'theme' => $user->preferences['theme'] ?? '',
        ];

        return [
            ...$shared,
            'name' => $name,
            'primaryCurrency' => $primaryCurrency,
            'flash' => [
                'success' => $success,
                'error' => $error,
            ],
            'auth' => [
                'user' => $authUser,
                'preferences' => $preferences,
            ],
        ];
    }
}

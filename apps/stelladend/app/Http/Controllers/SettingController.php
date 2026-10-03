<?php

namespace App\Http\Controllers;

use App\Http\Requests\Settings\DeleteAccountRequest;
use App\Http\Requests\Settings\UpdateEmailRequest;
use App\Http\Requests\Settings\UpdateNotificationsRequest;
use App\Http\Requests\Settings\UpdatePasswordRequest;
use App\Http\Requests\Settings\UpdateSecondaryCurrencyRequest;
use App\Http\Requests\Settings\UpdateThemeRequest;
use App\Http\Resources\CurrencyResource;
use App\Http\Resources\PreferenceResource;
use App\Http\Resources\UserResource;
use App\Services\CurrencyService;
use App\Services\PreferenceService;
use App\Services\UserService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class SettingController extends Controller
{
    public function __construct(private readonly CurrencyService $currencyService, private readonly PreferenceService $preferenceService, private readonly UserService $userService) {}

    public function index(): Response
    {
        $userRaw = $this->userService->getUser();
        $user = UserResource::make($userRaw);

        $preferencesRaw = $this->preferenceService->getPreferences($userRaw->id);
        $preferences = PreferenceResource::make($preferencesRaw);

        $secondaryCurrenciesRaw = $this->currencyService->getSecondaryCurrencies();
        $secondaryCurrencies = CurrencyResource::collection($secondaryCurrenciesRaw);

        return Inertia::render('settings/Index', [
            'user' => $user,
            'preferences' => $preferences,
            'secondaryCurrencies' => $secondaryCurrencies,
        ]);
    }

    public function updateEmail(UpdateEmailRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $user = auth()->user();

        $this->userService->updateEmail($user->id, $validated);

        return back()->with('success', 'Email updated successfully.');
    }

    public function updatePassword(UpdatePasswordRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $user = auth()->user();

        $this->userService->updatePassword($user->id, $validated);

        return back()->with('success', 'Password updated successfully.');
    }

    public function updateNotifications(UpdateNotificationsRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $user = auth()->user();

        $this->preferenceService->update($user->id, $validated);

        return back()->with('success', 'Notification settings updated successfully.');
    }

    public function updateSecondaryCurrency(UpdateSecondaryCurrencyRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $user = auth()->user();

        $this->preferenceService->update($user->id, $validated);

        return back()->with('success', 'Secondary Currency updated successfully.');
    }

    public function updateTheme(UpdateThemeRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $user = auth()->user();

        $this->preferenceService->update($user->id, $validated);

        return back();
    }

    public function deleteAccount(DeleteAccountRequest $request): RedirectResponse
    {
        $user = auth()->user();

        $this->userService->delete($user->id, $request);

        return redirect('/');
    }
}

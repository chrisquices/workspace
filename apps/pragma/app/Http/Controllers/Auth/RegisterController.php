<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Services\Auth\RegisterService;
use Illuminate\Auth\Events\Registered;
use Illuminate\Contracts\Auth\StatefulGuard;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class RegisterController extends Controller
{
    public function __construct(private readonly StatefulGuard $guard, private readonly RegisterService $registerService) {}

    public function create(): Response
    {
        $passwordRules = Password::defaults()->toPasswordRulesString();

        return Inertia::render('auth/Register', [
            'passwordRules' => $passwordRules,
        ]);
    }

    public function store(RegisterRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $user = $this->registerService->register($data);

        event(new Registered($user));

        $this->guard->login($user);
        $request->session()->regenerate();

        $home = config()->string('fortify.home', '/dashboard');

        return redirect()->intended($home);
    }
}

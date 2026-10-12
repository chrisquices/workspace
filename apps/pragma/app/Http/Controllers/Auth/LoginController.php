<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Services\Auth\LoginService;
use Illuminate\Contracts\Auth\StatefulGuard;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;

class LoginController extends Controller
{
    public function __construct(private readonly StatefulGuard $guard, private readonly LoginService $loginService) {}

    public function create(Request $request): Response
    {
        $canResetPassword = Features::enabled(Features::resetPasswords());
        $status = $request->session()->get('status');

        return Inertia::render('auth/Login', [
            'canResetPassword' => $canResetPassword,
            'status' => $status,
        ]);
    }

    public function store(LoginRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $user = $this->loginService->authenticate(email: $data['email'], password: $data['password']);

        if ($user === null) {
            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        $this->guard->login(user: $user, remember: $request->boolean('remember'));
        $request->session()->regenerate();

        $home = config()->string('fortify.home', '/dashboard');

        return redirect()->intended($home);
    }
}

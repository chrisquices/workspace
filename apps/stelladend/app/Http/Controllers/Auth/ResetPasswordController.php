<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Models\User;
use App\Services\UserService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use UnexpectedValueException;

class ResetPasswordController extends Controller
{
    public function create(Request $request, string $token): Response
    {
        $email = $request->string('email')->toString();
        $passwordRules = PasswordRule::defaults()->toPasswordRulesString();

        return Inertia::render('auth/ResetPassword', [
            'email' => $email,
            'token' => $token,
            'passwordRules' => $passwordRules,
        ]);
    }

    public function store(ResetPasswordRequest $request, UserService $userService): RedirectResponse
    {
        $credentials = $request->validated();

        $status = Password::broker()->reset(credentials: $credentials, callback: function (User $user, string $password) use ($userService): void {
            $userService->resetPassword($user, $password);
        }, );

        if (! is_string($status)) {
            throw new UnexpectedValueException('Password reset status must be a string.');
        }

        if ($status !== Password::PASSWORD_RESET) {
            $message = trans($status);

            throw ValidationException::withMessages([
                'email' => $message,
            ]);
        }

        $message = trans($status);

        return redirect()->route('login')->with('status', $message);
    }
}

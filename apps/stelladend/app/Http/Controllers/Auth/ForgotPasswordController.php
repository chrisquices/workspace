<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ForgotPasswordController extends Controller
{
    public function create(Request $request): Response
    {
        $status = $request->session()->get('status');

        return Inertia::render('auth/ForgotPassword', [
            'status' => $status,
        ]);
    }

    public function store(ForgotPasswordRequest $request): RedirectResponse // TODO move all auth logic into services
    {
        $request = $request->validated();

        $status = Password::broker()->sendResetLink(credentials: $request);

        if ($status !== Password::RESET_LINK_SENT) {
            $message = trans($status);

            throw ValidationException::withMessages([
                'email' => $message,
            ]);
        }

        $message = trans($status);

        return back()->with('status', $message);
    }
}

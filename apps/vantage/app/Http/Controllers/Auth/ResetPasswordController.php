<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ResetPassword\SubmitResetPasswordRequest;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Http\Controllers\NewPasswordController;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class ResetPasswordController extends Controller
{
    public function index(Request $request): Response
    {
        $email = $request->email;
        $token = $request->route(param: 'token');
        $passwordRules = Password::defaults()->toPasswordRulesString();

        return Inertia::render(component: 'auth/ResetPassword', props: [
            'email' => $email,
            'token' => $token,
            'passwordRules' => $passwordRules,
        ]);
    }

    public function submit(SubmitResetPasswordRequest $request, NewPasswordController $controller): HttpResponse
    {
        $response = $controller->store(request: $request);

        return Router::toResponse(request: $request, response: $response);
    }
}

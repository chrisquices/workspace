<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ResetPasswords\SubmitResetPasswordRequest;
use App\Http\Resources\Auth\ResetPassword\ResetPasswordResource;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Http\Controllers\NewPasswordController;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class ResetPasswordController extends Controller
{
    public function index(Request $request): Response
    {

        $resetPassword = ResetPasswordResource::make(resource: $request)->resolve(request: $request);
        $email = $resetPassword['email'];
        $token = $resetPassword['token'];
        $passwordRules = $resetPassword['passwordRules'];

        return Inertia::render(component: 'Auth/ResetPassword', props: [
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

<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswords\SubmitForgotPasswordRequest;
use App\Http\Resources\Auth\ForgotPassword\ForgotPasswordResource;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Http\Controllers\PasswordResetLinkController;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class ForgotPasswordController extends Controller
{
    public function index(Request $request): Response
    {

        $forgotPassword = ForgotPasswordResource::make(resource: $request)->resolve(request: $request);
        $status = $forgotPassword['status'];

        return Inertia::render(component: 'Auth/ForgotPassword', props: [
            'status' => $status,
        ]);
    }

    public function submit(SubmitForgotPasswordRequest $request, PasswordResetLinkController $controller): HttpResponse
    {
        $response = $controller->store(request: $request);

        return Router::toResponse(request: $request, response: $response);
    }
}

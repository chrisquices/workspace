<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\Logins\SubmitLoginRequest;
use App\Http\Resources\Auth\Status\StatusResource;
use App\Services\LoginService;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class LoginController extends Controller
{
    public function __construct(private readonly LoginService $loginService) {}

    public function index(Request $request): Response
    {
        $sessionStatus = $request->session()->get(key: 'status');

        $statusRaw = $this->loginService->getStatus(status: $sessionStatus);
        $statusResult = StatusResource::make(resource: $statusRaw)->resolve(request: $request);

        $canResetPassword = $statusResult['canResetPassword'];
        $status = $statusResult['status'];

        return Inertia::render(component: 'Auth/Login', props: [
            'canResetPassword' => $canResetPassword,
            'status' => $status,
        ]);
    }

    public function submit(SubmitLoginRequest $request, AuthenticatedSessionController $controller): HttpResponse
    {
        $response = $controller->store(request: $request);

        return Router::toResponse(request: $request, response: $response);
    }
}

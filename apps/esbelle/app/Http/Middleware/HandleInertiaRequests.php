<?php

namespace App\Http\Middleware;

use App\Http\Resources\Config\ConfigResource;
use App\Http\Resources\User\UserResource;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{

    /** @var string */
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /** @return array<string, mixed> */
    public function share(Request $request): array
    {
        $user = $request->user();

        $configRaw = config('esbelle');
        $config = ConfigResource::make(resource: $configRaw)->resolve(request: $request);

        $name = config('app.name');
        $auth = [
            'user' => $user === null ? null : UserResource::make($user)->resolve($request),
        ];

        return [
            ...parent::share($request),
            'config' => $config,
            'name' => $name,
            'auth' => $auth,
        ];
    }
}

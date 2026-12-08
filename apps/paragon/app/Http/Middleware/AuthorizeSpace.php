<?php

namespace App\Http\Middleware;

use App\Services\SpaceService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

class AuthorizeSpace
{
    public function __construct(private readonly SpaceService $spaceService) {}

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string $parameter, string $ability): Response
    {
        $user = $request->user();

        if ($user === null) {
            abort(403);
        }

        $spaceRaw = $this->spaceService->getSpace($user->id, (string) $request->route($parameter));
        Gate::forUser($user)->authorize($ability, $spaceRaw);

        return $next($request);
    }
}

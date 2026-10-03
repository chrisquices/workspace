<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ClearPasswordVaultSession
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! str_starts_with($request->route()?->getName() ?? '', 'keys.')) {
//            session()->forget('keys_unlocked_at');
        }

        return $next($request);
    }
}

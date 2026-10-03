<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Inertia\Response;

class DesktopController extends Controller
{
    public function redirectToCode(): RedirectResponse
    {
        return to_route('code.index');
    }

    public function index(): Response
    {
        $preloadModules = array_values(array_filter(['code', 'terminal', 'review'], function (string $module): bool {
            return Route::has(name: "{$module}.index");
        }));

        return Inertia::render(component: 'Desktop', props: [
            'preloadModules' => $preloadModules,
        ]);
    }
}

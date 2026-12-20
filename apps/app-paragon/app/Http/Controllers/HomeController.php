<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'Home/Index', props: []);
    }

    public function show(): RedirectResponse
    {
        return to_route('dashboard.index');
    }
}

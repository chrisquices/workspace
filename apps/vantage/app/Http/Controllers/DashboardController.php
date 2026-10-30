<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        Gate::authorize(ability: 'view-dashboard');

        return Inertia::render(component: 'Dashboard/Index');
    }
}

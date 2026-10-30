<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ZoneController extends Controller
{
    public function index(): Response
    {
        Gate::authorize(ability: 'view-zones');

        return Inertia::render(component: 'Zones/Index');
    }
}

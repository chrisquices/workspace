<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class ZoneController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'Zones/Index');
    }
}

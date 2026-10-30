<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class LegalController extends Controller
{
    public function privacy(): Response
    {
        return Inertia::render(component: 'legal/Privacy');
    }

    public function terms(): Response
    {
        return Inertia::render(component: 'legal/Terms');
    }

    public function cookies(): Response
    {
        return Inertia::render(component: 'legal/Cookies');
    }

    public function accessibility(): Response
    {
        return Inertia::render(component: 'legal/Accessibility');
    }
}

<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class GenerationController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'generation/Index');
    }
}

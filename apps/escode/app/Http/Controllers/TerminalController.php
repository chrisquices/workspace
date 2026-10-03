<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class TerminalController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'terminal/Index');
    }
}

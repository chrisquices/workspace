<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class SessionsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'sessions/Index');
    }

    public function create(): Response
    {
        return $this->index();
    }
}

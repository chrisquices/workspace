<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class UsageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'Usage/Index', props: []);
    }
}

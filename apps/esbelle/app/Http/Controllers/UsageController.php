<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class UsageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'Usages/IndexUser', props: []);
    }

    public function indexAdmin(): Response
    {
        return Inertia::render(component: 'Usages/IndexAdmin', props: []);
    }
}

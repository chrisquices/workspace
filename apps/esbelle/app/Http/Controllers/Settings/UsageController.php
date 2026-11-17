<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class UsageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'Settings/UsageUser', props: []);
    }

    public function indexOperator(): Response
    {
        return Inertia::render(component: 'Settings/UsageOperator', props: []);
    }
}

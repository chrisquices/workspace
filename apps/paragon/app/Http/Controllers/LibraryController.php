<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class LibraryController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'Library/Index', props: []);
    }
}

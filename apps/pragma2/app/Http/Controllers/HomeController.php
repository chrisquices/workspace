<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'Home/Index', props: [
            'metadata' => [
                'title' => 'Programming classes in your browser',
                'description' => 'Teach programming with identical browser environments for every student. Pragma includes live guidance, video calls, lesson recording, and guest access.',
                'siteName' => config('app.name', 'Pragma'),
                'url' => route('home'),
                'image' => asset('android-chrome-512x512.png'),
            ],
        ]);
    }
}

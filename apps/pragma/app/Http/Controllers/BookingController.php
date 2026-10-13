<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class BookingController extends Controller
{
    public function index(): Response
    {
        return Inertia::render(component: 'booking/Index');
    }
}

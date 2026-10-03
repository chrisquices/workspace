<?php

namespace App\Http\Controllers;

class DashboardController extends Controller
{
    public function redirectToDashboard()
    {
        return to_route('dashboard.index');
    }

    public function index()
    {
        return inertia('Dashboard/Index');
    }
}

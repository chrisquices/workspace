<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\HomeController;
use Illuminate\Support\Facades\Route;

// Public routes.
Route::middleware([])->group(function () {

    // Home page.
    Route::prefix('')->name('')->group(function () {
        Route::get('/', [HomeController::class, 'index'])->name('home.index');
    });
});

// Authenticated routes.
Route::middleware(['auth', 'verified'])->group(function () {

    // Dashboard page.
    Route::prefix('')->name('')->group(function () {
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
    });
});

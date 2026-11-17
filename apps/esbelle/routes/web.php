<?php

use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\GenerationController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;

// Public routes
Route::middleware([])->group(function () {

    // Generation landing route
    Route::prefix('')->name('')->group(function () {
        Route::any('/', [GenerationController::class, 'redirectToIndex'])->name('home.index');
    });
});

// Guest routes
Route::middleware('guest')->group(function () {

    // Login routes
    Route::prefix('')->name('')->group(function () {
        Route::get('/login', [LoginController::class, 'index'])->name('login');
        Route::post('/login', [LoginController::class, 'submit'])->middleware('throttle:login')->name('login.store');
    });

});

// Authenticated routes
Route::middleware('auth')->group(function () {

    // Logout routes
    Route::prefix('')->name('')->group(function () {
        Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');
    });
});

// Application routes
Route::middleware(['auth', 'verified'])->group(function () {

    // Generation routes
    Route::prefix('generations')->name('generations.')->group(function () {
        Route::get('/', [GenerationController::class, 'index'])->name('index');
        Route::post('/', [GenerationController::class, 'store'])->middleware('throttle:20,1')->name('store');
        Route::post('/estimate', [GenerationController::class, 'estimate'])->middleware('throttle:120,1')->name('estimate');
    });
});

<?php

use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\GenerationController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;
use Laravel\Fortify\Http\Controllers\ConfirmablePasswordController;
use Laravel\Fortify\Http\Controllers\ConfirmedPasswordStatusController;

Route::redirect('/', '/generations')->name('home.index');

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

    Route::get('generations', [GenerationController::class, 'index'])->name('generations.index');
    Route::post('generations/estimate', [GenerationController::class, 'estimate'])->middleware('throttle:120,1')->name('generations.estimate');
});

<?php

use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\ResetPasswordController;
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

    // Password reset request routes
    Route::prefix('')->name('')->group(function () {
        Route::get('/forgot-password', [ForgotPasswordController::class, 'index'])->name('password.request');
        Route::post('/forgot-password', [ForgotPasswordController::class, 'submit'])->name('password.email');
    });

    // Password reset routes
    Route::prefix('')->name('')->group(function () {
        Route::get('/reset-password/{token}', [ResetPasswordController::class, 'index'])->name('password.reset');
        Route::post('/reset-password', [ResetPasswordController::class, 'submit'])->name('password.update');
    });
});

// Authenticated routes
Route::middleware('auth')->group(function () {

    // Logout routes
    Route::prefix('')->name('')->group(function () {
        Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');
    });

    // Password confirmation routes
    Route::prefix('')->name('')->group(function () {
        Route::get('/user/confirm-password', [ConfirmablePasswordController::class, 'show'])->name('password.confirm');
        Route::post('/user/confirm-password', [ConfirmablePasswordController::class, 'store'])->name('password.confirm.store');
    });

    // Password confirmation status routes
    Route::prefix('')->name('')->group(function () {
        Route::get('/user/confirmed-password-status', [ConfirmedPasswordStatusController::class, 'show'])->name('password.confirmation');
    });
});

// Application routes
Route::middleware(['auth', 'verified'])->group(function () {

    Route::get('generations', [GenerationController::class, 'index'])->name('generations.index');

    // User routes
    Route::prefix('')->name('')->group(function () {
        Route::get('users', [UserController::class, 'index'])->name('users.index');
        Route::post('users', [UserController::class, 'store'])->name('users.store');
        Route::put('users/{id}', [UserController::class, 'update'])->whereNumber('id')->name('users.update');
        Route::delete('users/{id}', [UserController::class, 'delete'])->whereNumber('id')->name('users.delete');
    });
});

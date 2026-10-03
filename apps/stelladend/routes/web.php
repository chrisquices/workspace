<?php

use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Auth\ResetPasswordController;
use App\Http\Controllers\CalendarController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\PortfolioController;
use App\Http\Controllers\PortfolioHoldingController;
use App\Http\Controllers\SecurityController;
use App\Http\Controllers\SettingController;
use Illuminate\Support\Facades\Route;

// Public
// Route::get('/auth/google/redirect', [AuthGoogleController::class, 'redirect'])->name('auth.google.redirect');
// Route::get('/auth/google/callback', [AuthGoogleController::class, 'callback'])->name('auth.google.callback');

Route::get('/', [HomeController::class, 'index'])->middleware('guest')->name('index');

Route::middleware('guest')->group(function (): void {
    Route::get('/register', [RegisterController::class, 'create'])->name('register');
    Route::post('/register', [RegisterController::class, 'store'])->name('register.store');
    Route::get('/forgot-password', [ForgotPasswordController::class, 'create'])->name('password.request');
    Route::post('/forgot-password', [ForgotPasswordController::class, 'store'])->name('password.email');
    Route::get('/reset-password/{token}', [ResetPasswordController::class, 'create'])->name('password.reset');
    Route::post('/reset-password', [ResetPasswordController::class, 'store'])->name('password.update');
});

Route::middleware(['auth', 'verified'])->group(function () {

    // Dashboard
    Route::prefix('')->name('dashboard.')->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'index'])->name('index');
    });

    // Securities
    Route::prefix('securities')->name('securities.')->whereUuid('security')->group(function () {
        Route::get('/search', [SecurityController::class, 'search'])->name('search');
    });

    // Portfolios
    Route::prefix('portfolios')->name('portfolios.')->whereUuid('portfolio')->group(function () {
        Route::get('/', [PortfolioController::class, 'index'])->name('index');
        Route::post('/store', [PortfolioController::class, 'store'])->name('store');
        Route::get('/{portfolio:uid}', [PortfolioController::class, 'show'])->name('show');
        Route::patch('/{portfolio:uid}/update', [PortfolioController::class, 'update'])->name('update');
        Route::delete('/{portfolio:uid}/delete', [PortfolioController::class, 'delete'])->name('delete');
        Route::post('/{portfolio:uid}/import-from-csv', [PortfolioController::class, 'importFromCsv'])->name('import');

        Route::prefix('/{portfolio:uid}/portfolio-holdings')->name('portfolio-holdings.')->group(function () {
            Route::post('/update', [PortfolioHoldingController::class, 'update'])->name('update');
        });
    });

    // Calendar
    Route::prefix('calendar')->name('calendar.')->group(function () {
        Route::get('/', [CalendarController::class, 'index'])->name('index');
        Route::patch('/toggle-portfolio-inclusion', [CalendarController::class, 'togglePortfolioInclusion'])->name('toggle-portfolio-inclusion');
    });

    // Settings
    Route::prefix('settings')->name('settings.')->group(function () {
        Route::get('/', [SettingController::class, 'index'])->name('index');

        Route::patch('/update-email', [SettingController::class, 'updateEmail'])->name('update-email');
        Route::patch('/update-password', [SettingController::class, 'updatePassword'])->name('update-password');
        Route::patch('/update-notifications', [SettingController::class, 'updateNotifications'])->name('update-notifications');
        Route::patch('/update-secondary-currency', [SettingController::class, 'updateSecondaryCurrency'])->name('update-secondary-currency');
        Route::patch('/update-theme', [SettingController::class, 'updateTheme'])->name('update-theme');
        Route::delete('/delete-account', [SettingController::class, 'deleteAccount'])->name('delete-account');
    });
});

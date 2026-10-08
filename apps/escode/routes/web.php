<?php

use App\Http\Controllers\CodeController;
use App\Http\Controllers\GenerationController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\RealtimeController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\TestController;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Support\Facades\Route;

// Web
Route::middleware('web')->group(function () {

    // Test
    Route::prefix('test')->name('test.')->group(function () {
        Route::get('/', [TestController::class, 'index'])->name('index');
    });

    // Home
    Route::prefix('')->name('')->group(function () {
        Route::any('/', [HomeController::class, 'index'])->name('home');
    });

    // Code
    Route::prefix('code')->name('code.')->group(function () {
        Route::get('/', [CodeController::class, 'index'])->name('index');
    });

    // Generation
    Route::prefix('generation')->name('generation.')->group(function () {
        Route::get('/', [GenerationController::class, 'index'])->name('index');
    });
});

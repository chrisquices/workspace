<?php

use App\Http\Controllers\AgentController;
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

    // Agent
    Route::prefix('agent')->name('agent.')->group(function () {
        Route::get('/', [AgentController::class, 'index'])->name('index');
        Route::post('/messages', [AgentController::class, 'sendMessage'])
            ->name('messages.store');
    });

    // Generation
    Route::prefix('generation')->name('generation.')->group(function () {
        Route::get('/', [GenerationController::class, 'index'])->name('index');
    });
});

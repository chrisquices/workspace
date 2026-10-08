<?php

use App\Http\Controllers\AgentController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\LibraryController;
use Illuminate\Support\Facades\Route;

// Web
Route::middleware('web')->group(function () {

    // Home
    Route::prefix('')->name('')->group(function () {
        Route::any('/', [HomeController::class, 'index'])->name('home');
    });

    // Agent
    Route::prefix('agent')->name('agent.')->group(function () {
        Route::get('/', [AgentController::class, 'index'])->name('index');
    });

    // Library
    Route::prefix('library')->name('library.')->group(function () {
        Route::get('/', [LibraryController::class, 'index'])->name('index');
    });

});

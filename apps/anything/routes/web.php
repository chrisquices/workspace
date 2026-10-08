<?php

use App\Http\Controllers\HomeController;
use Illuminate\Support\Facades\Route;

// Public web pages.
Route::middleware('web')->group(function (): void {

    // Home page.
    Route::prefix('')->name('')->group(function (): void {
        Route::get('/', [HomeController::class, 'index'])->name('home');
    });
});

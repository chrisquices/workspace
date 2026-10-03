<?php

use App\Http\Controllers\AiStudioController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\FileController;
use App\Http\Controllers\LibraryController;
use App\Http\Controllers\StudioController;
use App\Http\Controllers\UploadController;
use Illuminate\Support\Facades\Route;

// Public
Route::redirect('/', '/library')->name('home');

Route::middleware('guest')->group(function (): void {
    Route::get('/register', [RegisterController::class, 'create'])->name('register');
    Route::post('/register', [RegisterController::class, 'store'])->name('register.store');
});

Route::middleware(['auth', 'verified'])->group(function () {

    // Library
    Route::prefix('library')->name('library.')->group(function () {
        Route::get('/', [LibraryController::class, 'index'])->name('index');
    });

    // Studio
    Route::prefix('studio')->name('studio.')->group(function () {
        Route::get('/', [StudioController::class, 'index'])->name('index');
        Route::get('/get-file-picker-data', [StudioController::class, 'getFilePickerData'])->name('get-file-picker-data');
    });

    // AI Studio
    Route::prefix('ai-studio')->name('ai-studio.')->group(function () {
        Route::get('/', [AiStudioController::class, 'index'])->name('index');
        Route::post('/workflow', [AiStudioController::class, 'inspectWorkflow'])->name('workflow');
        Route::post('/generate', [AiStudioController::class, 'generate'])->name('generate');
        Route::get('/jobs/{job}', [AiStudioController::class, 'show'])->whereUuid('job')->name('show');
    });

    // Files
    Route::prefix('files')->name('files.')->whereUuid('uid')->group(function () {
        Route::delete('/delete-multiple', [FileController::class, 'deleteMultiple'])->name('delete-multiple');
        Route::get('/{uid}', [FileController::class, 'show'])->name('show');
        Route::get('/{uid}/download', [FileController::class, 'download'])->name('download');
        Route::delete('/{uid}/delete', [FileController::class, 'delete'])->name('delete');
        Route::get('/{uid}/thumbnail', [FileController::class, 'thumbnail'])->name('thumbnail');
        Route::get('/{uid}/thumbnail/animated', [FileController::class, 'thumbnail'])->defaults('animated', true)->name('thumbnail.animated');
    });

    // Uploads
    Route::prefix('uploads')->name('uploads.')->group(function () {
        Route::post('/', [UploadController::class, 'store'])->name('store');
    });
});

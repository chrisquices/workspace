<?php

use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\ResetPasswordController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FileController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\PreferenceController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SpaceController;
use App\Http\Controllers\UploadController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;
use Laravel\Fortify\Http\Controllers\ConfirmablePasswordController;
use Laravel\Fortify\Http\Controllers\ConfirmedPasswordStatusController;

// Guest routes
Route::middleware('guest')->group(function () {

    // Home routes
    Route::prefix('')->name('')->group(function () {
        Route::get('/', [HomeController::class, 'index'])->name('home.index');
    });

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

// Dashboard middleware
Route::middleware(['auth', 'verified'])->group(function () {

    // Dashboard routes
    Route::prefix('')->name('')->group(function () {
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard.index');
    });

    // Space routes
    Route::prefix('')->name('')->group(function () {
        Route::get('spaces', [SpaceController::class, 'index'])->name('spaces.index');
        Route::get('spaces/{uid}', [SpaceController::class, 'show'])->name('spaces.show');
        Route::get('spaces/{uid}/trash', [SpaceController::class, 'show'])->name('spaces.trash');
        Route::post('spaces', [SpaceController::class, 'store'])->name('spaces.store');
        Route::patch('spaces/{uid}', [SpaceController::class, 'update'])->whereUuid('uid')->name('spaces.update');
        Route::delete('spaces/{uid}', [SpaceController::class, 'delete'])->whereUuid('uid')->name('spaces.delete');
    });

    // Collections
    Route::prefix('spaces/{spaceUid}/collections')->name('collections.')->whereUuid('spaceUid')->group(function () {
        Route::post('/', [CollectionController::class, 'store'])->name('store');
        Route::patch('/reorder', [CollectionController::class, 'reorder'])->name('reorder');
        Route::patch('/{uid}', [CollectionController::class, 'update'])->whereUuid('uid')->name('update');
        Route::delete('/{uid}', [CollectionController::class, 'delete'])->whereUuid('uid')->name('delete');
    });

    // Files
    Route::prefix('files')->name('files.')->whereUuid('uid')->group(function () {
        Route::post('/store', [FileController::class, 'store'])->name('store');
        Route::patch('/move', [FileController::class, 'move'])->name('move');
        Route::post('/copy', [FileController::class, 'copy'])->name('copy');
        Route::patch('/restore-multiple', [FileController::class, 'restoreMultiple'])->name('restore-multiple');
        Route::delete('/delete-multiple', [FileController::class, 'deleteMultiple'])->name('delete-multiple');
        Route::delete('/purge-multiple', [FileController::class, 'purgeMultiple'])->name('purge-multiple');
        Route::get('/download-multiple', [FileController::class, 'downloadMultiple'])->name('download-multiple');
        Route::patch('/{uid}', [FileController::class, 'update'])->name('update');
        Route::get('/{uid}', [FileController::class, 'show'])->name('show');
        Route::post('/{uid}/tags', [FileController::class, 'generateTags'])->name('generate-tags');
        Route::get('/{uid}/download', [FileController::class, 'download'])->name('download');
        Route::delete('/{uid}/delete', [FileController::class, 'delete'])->name('delete');
        Route::patch('/{uid}/restore', [FileController::class, 'restore'])->name('restore');
        Route::delete('/{uid}/purge', [FileController::class, 'purge'])->name('purge');
        Route::get('/{uid}/thumbnail', [FileController::class, 'thumbnail'])->name('thumbnail');
        Route::get('/{uid}/thumbnail/animated', [FileController::class, 'thumbnail'])->defaults('animated', true)->name('thumbnail.animated');
    });

    // Uploads
    Route::prefix('uploads')->name('uploads.')->group(function () {
        Route::post('/', [UploadController::class, 'store'])->name('store');
    });

    // Preference routes
    Route::prefix('')->name('')->group(function () {
        Route::put('preferences/update', [PreferenceController::class, 'update'])->name('preferences.update');
    });

    // Role routes
    Route::prefix('')->name('')->group(function () {
        Route::get('roles', [RoleController::class, 'index'])->name('roles.index');
        Route::post('roles', [RoleController::class, 'store'])->name('roles.store');
        Route::put('roles/{id}', [RoleController::class, 'update'])->whereNumber('id')->name('roles.update');
        Route::delete('roles/{id}', [RoleController::class, 'delete'])->whereNumber('id')->name('roles.delete');
    });

    // User routes
    Route::prefix('')->name('')->group(function () {
        Route::get('users', [UserController::class, 'index'])->name('users.index');
        Route::post('users', [UserController::class, 'store'])->name('users.store');
        Route::put('users/{id}', [UserController::class, 'update'])->whereNumber('id')->name('users.update');
        Route::delete('users/{id}', [UserController::class, 'delete'])->whereNumber('id')->name('users.delete');
    });
});

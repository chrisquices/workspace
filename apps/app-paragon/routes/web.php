<?php

use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\ResetPasswordController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FileController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\MediaController;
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
    Route::prefix('home')->name('home.')->group(function () {
        Route::get('/index', [HomeController::class, 'index'])->name('index');
    });

    // Login routes
    Route::prefix('login')->name('login.')->group(function () {
        Route::get('/index', [LoginController::class, 'index'])->name('index');
        Route::post('/submit', [LoginController::class, 'submit'])->middleware('throttle:login')->name('submit');
    });

    // Password reset request routes
    Route::prefix('forgot-password')->name('forgot-password.')->group(function () {
        Route::get('/index', [ForgotPasswordController::class, 'index'])->name('index');
        Route::post('/submit', [ForgotPasswordController::class, 'submit'])->name('submit');
    });

    // Password reset routes
    Route::prefix('reset-password')->name('reset-password.')->group(function () {
        Route::get('/{token}/index', [ResetPasswordController::class, 'index'])->name('index');
        Route::post('/submit', [ResetPasswordController::class, 'submit'])->name('submit');
    });
});

// Authenticated routes
Route::middleware('auth')->group(function () {

    Route::get('/', [HomeController::class, 'show'])->name('show');

    // Logout routes
    Route::prefix('logout')->name('logout.')->group(function () {
        Route::post('/destroy', [AuthenticatedSessionController::class, 'destroy'])->name('destroy');
    });

    // Password confirmation routes
    Route::prefix('confirm-password')->name('confirm-password.')->group(function () {
        Route::get('/', [ConfirmablePasswordController::class, 'show'])->name('show');
        Route::post('/store', [ConfirmablePasswordController::class, 'store'])->name('store');
    });

    // Password confirmation status routes
    Route::prefix('confirmed-password-status')->name('confirmed-password-status.')->group(function () {
        Route::get('/', [ConfirmedPasswordStatusController::class, 'show'])->name('show');
    });
});

// Dashboard middleware
Route::middleware(['auth', 'verified'])->group(function () {

    // Dashboard routes
    Route::prefix('dashboard')->name('dashboard.')->group(function () {
        Route::get('/index', [DashboardController::class, 'index'])->name('index');
    });

    // Media
    Route::get('/media/{uid}', [MediaController::class, 'show'])->whereUuid('uid')->name('media.show');

    // Space routes
    Route::prefix('spaces')->name('spaces.')->group(function () {
        Route::get('/', [SpaceController::class, 'index'])->name('index');
        Route::get('/{spaceUid}', [SpaceController::class, 'show'])->name('show');
        Route::get('/{spaceUid}/trash', [SpaceController::class, 'trash'])->name('trash');
        Route::delete('/{spaceUid}/empty-trash', [SpaceController::class, 'emptyTrash'])->whereUuid('spaceUid')->name('empty-trash');
        Route::post('/store', [SpaceController::class, 'store'])->name('store');
        Route::patch('/{spaceUid}/update', [SpaceController::class, 'update'])->whereUuid('spaceUid')->name('update');
        Route::delete('/{spaceUid}/delete', [SpaceController::class, 'delete'])->whereUuid('spaceUid')->name('delete');

        // Collection routes
        Route::prefix('{spaceUid}/collections')->name('collections.')->whereUuid(['spaceUid', 'collectionUid'])->group(function () {
            Route::post('/store', [CollectionController::class, 'store'])->name('store');
            Route::patch('/reorder', [CollectionController::class, 'reorder'])->name('reorder');
            Route::patch('/{collectionUid}/update', [CollectionController::class, 'update'])->name('update');
            Route::delete('/{collectionUid}/delete', [CollectionController::class, 'delete'])->name('delete');
        });
    });

    // Files
    Route::prefix('files')->name('files.')->whereUuid('uid')->group(function () {
        Route::get('/index', [FileController::class, 'index'])->name('index');
        Route::post('/store', [FileController::class, 'store'])->name('store');
        Route::patch('/move', [FileController::class, 'move'])->name('move');
        Route::post('/copy', [FileController::class, 'copy'])->name('copy');
        Route::delete('/delete-multiple', [FileController::class, 'deleteMultiple'])->name('delete-multiple');
        Route::delete('/delete-multiple-permanently', [FileController::class, 'deleteMultiplePermanently'])->name('delete-multiple-permanently');
        Route::post('/download-multiple', [FileController::class, 'downloadMultiple'])->name('download-multiple');
        Route::patch('/{uid}/update', [FileController::class, 'update'])->name('update');
        Route::get('/{uid}/tag-options', [FileController::class, 'tagOptions'])->name('tag-options');
        Route::post('/{uid}/add-tags', [FileController::class, 'addTags'])->name('add-tags');
        Route::get('/{uid}', [FileController::class, 'show'])->name('show');
        Route::post('/{uid}/generate-tags', [FileController::class, 'generateTags'])->name('generate-tags');
        Route::post('/{uid}/save-hash', [FileController::class, 'saveHash'])->name('save-hash');
        Route::get('/{uid}/download', [FileController::class, 'download'])->name('download');
        Route::delete('/{uid}/delete', [FileController::class, 'delete'])->name('delete');
        Route::delete('/{uid}/delete-permanently', [FileController::class, 'deletePermanently'])->name('delete-permanently');
        Route::get('/{uid}/thumbnail', [FileController::class, 'thumbnail'])->name('thumbnail');
        Route::get('/{uid}/thumbnail-animated', [FileController::class, 'thumbnailAnimated'])->name('thumbnail-animated');
    });

    // Uploads
    Route::prefix('uploads')->name('uploads.')->group(function () {
        Route::post('/store', [UploadController::class, 'store'])->name('store');
    });

    // Preference routes
    Route::prefix('preferences')->name('preferences.')->group(function () {
        Route::put('/update', [PreferenceController::class, 'update'])->name('update');
    });

    // Role routes
    Route::prefix('roles')->name('roles.')->group(function () {
        Route::get('/index', [RoleController::class, 'index'])->name('index');
        Route::post('/store', [RoleController::class, 'store'])->name('store');
        Route::put('/{id}/update', [RoleController::class, 'update'])->whereNumber('id')->name('update');
        Route::delete('/{id}/delete', [RoleController::class, 'delete'])->whereNumber('id')->name('delete');
    });

    // User routes
    Route::prefix('users')->name('users.')->group(function () {
        Route::get('/index', [UserController::class, 'index'])->name('index');
        Route::post('/store', [UserController::class, 'store'])->name('store');
        Route::put('/{id}/update', [UserController::class, 'update'])->whereNumber('id')->name('update');
        Route::delete('/{id}/delete', [UserController::class, 'delete'])->whereNumber('id')->name('delete');
    });
});

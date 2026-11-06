<?php

use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\ResetPasswordController;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\OverworldController;
use App\Http\Controllers\PreferenceController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\ZoneController;
use App\Http\Controllers\ZoneShapeController;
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

    // Overworld routes
    Route::prefix('')->name('')->group(function () {
        Route::get('overworld', [OverworldController::class, 'index'])->name('overworld.index');
    });

    // Zone routes
    Route::prefix('')->name('')->group(function () {
        Route::post('zones', [ZoneController::class, 'store'])->name('zones.store');
        Route::put('zones/{uid}', [ZoneController::class, 'update'])->name('zones.update');
        Route::delete('zones/{uid}', [ZoneController::class, 'delete'])->name('zones.delete');
    });

    // Preference routes
    Route::prefix('')->name('')->group(function () {
        Route::put('preferences', [PreferenceController::class, 'update'])->name('preferences.update');
    });

    // Staff routes
    Route::prefix('')->name('')->group(function () {
        Route::get('zones/{zoneUid}/shapes/{shapeUid}', [ZoneShapeController::class, 'show'])->name('zone-shapes.show');
        Route::put('zones/{zoneUid}/shapes/{shapeUid}', [ZoneShapeController::class, 'update'])->name('zone-shapes.update');
    });

    // Staff routes
    Route::prefix('')->name('')->group(function () {
        Route::get('staff', [StaffController::class, 'index'])->name('staff.index');
        Route::post('staff', [StaffController::class, 'store'])->name('staff.store');
        Route::put('staff/{uid}', [StaffController::class, 'update'])->name('staff.update');
        Route::delete('staff/{uid}', [StaffController::class, 'delete'])->name('staff.delete');
    });

    // Department routes
    Route::prefix('')->name('')->group(function () {
        Route::get('departments', [DepartmentController::class, 'index'])->name('departments.index');
        Route::post('departments', [DepartmentController::class, 'store'])->name('departments.store');
        Route::put('departments/{uid}', [DepartmentController::class, 'update'])->name('departments.update');
        Route::delete('departments/{uid}', [DepartmentController::class, 'delete'])->name('departments.delete');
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

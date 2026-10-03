<?php

use App\Http\Controllers\CodeController;
use App\Http\Controllers\DesktopController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\TerminalController;
use Illuminate\Support\Facades\Route;

// Web
Route::middleware('web')->group(function () {

    // Desktop
    Route::prefix('')->name('')->group(function () {
        Route::any('/', [DesktopController::class, 'redirectToCode'])->name('home');
        Route::get('/desktop', [DesktopController::class, 'index'])->name('desktop');
    });

    // Code
    Route::prefix('code')->name('code.')->group(function () {
        Route::post('/', [CodeController::class, 'sendMessage'])->name('store');
        Route::get('/{conversationId?}', [CodeController::class, 'index'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('index');
        Route::get('/{conversationId}/changes', [CodeController::class, 'changes'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('changes');
        Route::post('/{conversationId}/stage', [CodeController::class, 'stageFile'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('stage');
        Route::post('/{conversationId}/unstage', [CodeController::class, 'unstageFile'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('unstage');
        Route::post('/{conversationId}/editor', [CodeController::class, 'openEditor'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('editor.open');
        Route::post('/{conversationId}/messages', [CodeController::class, 'sendMessage'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('messages.store');
        Route::post('/{conversationId}/messages/{messageId}/retry', [CodeController::class, 'retryMessage'])->where(['conversationId' => 'ses_[A-Za-z0-9]{1,251}', 'messageId' => 'msg_[A-Za-z0-9-]{1,251}'])->name('messages.retry');
        Route::post('/{conversationId}/messages/{messageId}/edit', [CodeController::class, 'editMessage'])->where(['conversationId' => 'ses_[A-Za-z0-9]{1,251}', 'messageId' => 'msg_[A-Za-z0-9-]{1,251}'])->name('messages.edit');
    });

    // Terminal
    Route::prefix('terminal')->name('terminal.')->group(function () {
        Route::get('/', [TerminalController::class, 'index'])->name('index');
    });

    // Settings
    Route::prefix('settings')->name('settings.')->group(function () {
        Route::get('/', [SettingController::class, 'index'])->name('index');
        Route::patch('/editor', [SettingController::class, 'updateEditor'])->name('editor.update');
    });
});

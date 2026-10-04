<?php

use App\Http\Controllers\CodeController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\PinnedConversationController;
use App\Http\Controllers\SettingController;
use Illuminate\Support\Facades\Route;

// Web
Route::middleware('web')->group(function () {

    // Home
    Route::prefix('')->name('')->group(function () {
        Route::any('/', [HomeController::class, 'index'])->name('home');
    });

    // Code
    Route::prefix('code')->name('code.')->group(function () {
        Route::post('/', [CodeController::class, 'sendMessage'])->name('store');
        Route::get('/{conversationId?}', [CodeController::class, 'index'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('index');
        Route::get('/{conversationId}/changes', [CodeController::class, 'changes'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('changes');
        Route::post('/{conversationId}/stage', [CodeController::class, 'stageFile'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('stage');
        Route::post('/{conversationId}/unstage', [CodeController::class, 'unstageFile'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('unstage');
        Route::post('/{conversationId}/editor', [CodeController::class, 'openEditor'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('editor.open');
        Route::patch('/{conversationId}/title', [CodeController::class, 'renameConversation'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('rename');
        Route::post('/{conversationId}/messages', [CodeController::class, 'sendMessage'])->where('conversationId', 'ses_[A-Za-z0-9]{1,251}')->name('messages.store');
        Route::post('/{conversationId}/messages/{messageId}/retry', [CodeController::class, 'retryMessage'])->where(['conversationId' => 'ses_[A-Za-z0-9]{1,251}', 'messageId' => 'msg_[A-Za-z0-9-]{1,251}'])->name('messages.retry');
        Route::post('/{conversationId}/messages/{messageId}/edit', [CodeController::class, 'editMessage'])->where(['conversationId' => 'ses_[A-Za-z0-9]{1,251}', 'messageId' => 'msg_[A-Za-z0-9-]{1,251}'])->name('messages.edit');
    });

    // Pinned conversations
    Route::prefix('pinned-conversations')->name('pinned-conversations.')->group(function () {
        Route::post('/', [PinnedConversationController::class, 'store'])->name('store');
        Route::delete('/', [PinnedConversationController::class, 'delete'])->name('delete');
    });

    // Settings
    Route::prefix('settings')->name('settings.')->group(function () {
        Route::get('/', [SettingController::class, 'index'])->name('index');
        Route::patch('/editor', [SettingController::class, 'updateEditor'])->name('editor.update');
    });
});

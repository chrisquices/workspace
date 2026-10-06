<?php

use App\Http\Controllers\CodeController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\PinnedConversationController;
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

    // Realtime
    Route::prefix('code')->name('code.')->group(function () {

        // Live updates
        Route::prefix('realtime')->name('realtime.')->withoutMiddleware(HandleInertiaRequests::class)->group(function () {
            Route::get('/', [RealtimeController::class, 'configuration'])->name('configuration');
            Route::post('/auth', [RealtimeController::class, 'authorizeChannel'])->name('auth');
        });
    });

    // Code
    Route::prefix('code')->name('code.')->group(function () {
        Route::get('/', [CodeController::class, 'index'])->name('index');

        Route::withoutMiddleware(HandleInertiaRequests::class)->group(function () {
            Route::post('/', [CodeController::class, 'sendMessage'])->name('store');
            Route::get('/agents', [CodeController::class, 'agents'])->name('agents');
            Route::get('/models', [CodeController::class, 'models'])->name('models');
            Route::get('/{conversationId}/requests', [CodeController::class, 'requests'])->name('requests');
            Route::delete('/{conversationId}/forms/{formId}', [CodeController::class, 'cancelForm'])->name('forms.cancel');
            Route::post('/{conversationId}/forms/{formId}', [CodeController::class, 'replyForm'])->name('forms.reply');
            Route::post('/{conversationId}/permissions/{permissionId}', [CodeController::class, 'replyPermission'])->name('permissions.reply');
            Route::post('/{conversationId}/interrupt', [CodeController::class, 'interruptConversation'])->name('interrupt');
            Route::get('/projects', [CodeController::class, 'projects'])->name('projects');
            Route::get('/{conversationId}', [CodeController::class, 'conversation'])->name('conversation');
            Route::get('/{conversationId}/changes', [CodeController::class, 'changes'])->name('changes');
            Route::post('/{conversationId}/stage', [CodeController::class, 'stageFile'])->name('stage');
            Route::post('/{conversationId}/unstage', [CodeController::class, 'unstageFile'])->name('unstage');
            Route::post('/{conversationId}/editor', [CodeController::class, 'openEditor'])->name('editor.open');
            Route::patch('/{conversationId}/title', [CodeController::class, 'renameConversation'])->name('rename');
            Route::post('/{conversationId}/messages', [CodeController::class, 'sendMessage'])->name('messages.store');
            Route::post('/{conversationId}/messages/{messageId}/retry', [CodeController::class, 'retryMessage'])->name('messages.retry');
            Route::post('/{conversationId}/messages/{messageId}/edit', [CodeController::class, 'editMessage'])->name('messages.edit');
        });
    });

    // Pinned conversations
    Route::prefix('pinned-conversations')->name('pinned-conversations.')->withoutMiddleware(HandleInertiaRequests::class)->group(function () {
        Route::post('/', [PinnedConversationController::class, 'store'])->name('store');
        Route::delete('/', [PinnedConversationController::class, 'delete'])->name('delete');
    });

    // Settings
    Route::prefix('settings')->name('settings.')->group(function () {
        Route::get('/', [SettingController::class, 'index'])->name('index');
        Route::patch('/editor', [SettingController::class, 'updateEditor'])->name('editor.update');
    });
});

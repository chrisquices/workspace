<?php

use App\Http\Controllers\BookmarkController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DownloadController;
use App\Http\Controllers\DriveController;
use App\Http\Controllers\FileController;
use App\Http\Controllers\IndexController;
use App\Http\Controllers\KeyController;
use App\Http\Controllers\LoginController;
use App\Http\Controllers\MusicController;
use App\Http\Controllers\NoteController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\ThumbController;
use App\Http\Controllers\XAiController;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Support\Facades\Route;

// Login
Route::get('/login', [LoginController::class, 'index'])->name('login');
Route::post('/login', [LoginController::class, 'store'])->name('login.store')->middleware('throttle:login');

Route::middleware('auth')->group(function () {

    // Logout
    Route::post('/logout', [LoginController::class, 'destroy'])->name('logout');

    // Dashboard
    Route::get('/', [DashboardController::class, 'redirectToDashboard'])->name('index');
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard.index');

    // Categories
    Route::prefix('categories')->name('categories.')->group(function () {
        Route::post('/store', [CategoryController::class, 'store'])->name('store');
        Route::post('/update', [CategoryController::class, 'update'])->name('update');
        Route::post('/reorder', [CategoryController::class, 'reorder'])->name('reorder');
        Route::post('/update-data', [CategoryController::class, 'updateData'])->name('update-data');
        Route::post('/delete', [CategoryController::class, 'delete'])->name('delete');
    });

    // Files
    Route::prefix('files')->name('files.')->group(function () {
        Route::get('/{uid}/info', [FileController::class, 'info'])->name('info')->withoutMiddleware([HandleInertiaRequests::class]);
        Route::get('/{uid}/stream', [FileController::class, 'stream'])->name('stream')->withoutMiddleware([HandleInertiaRequests::class]);
        Route::get('/{uid}/download', [FileController::class, 'download'])->name('download')->withoutMiddleware([HandleInertiaRequests::class]);
    });

    // Thumbs
    Route::prefix('thumbs')->name('thumbs.')->group(function () {
        Route::get('/{uid}', [ThumbController::class, 'show'])->name('show');
    });

    // Drive
    Route::prefix('drive')->name('drive.')->group(function () {
        Route::get('/', [DriveController::class, 'index'])->name('index');
        Route::post('/new-folder', [DriveController::class, 'newFolder'])->name('new-folder');
        Route::post('/upload', [DriveController::class, 'upload'])->name('upload');
        Route::post('/rename', [DriveController::class, 'rename'])->name('rename');
        Route::post('/move', [DriveController::class, 'move'])->name('move');
        Route::post('/delete', [DriveController::class, 'delete'])->name('delete');
        Route::post('/check-if-folder-exists', [DriveController::class, 'checkIfFolderExists'])->name('check-if-folder-exists');
        Route::post('/download', [DriveController::class, 'download'])->name('download');
        Route::post('/update-thumb', [DriveController::class, 'updateThumb'])->name('update-thumb');
        Route::post('/delete-thumb', [DriveController::class, 'deleteThumb'])->name('delete-thumb');
        Route::get('/{categoryOrFolderUid}', [DriveController::class, 'show'])->name('show');
    });

    // Music
    Route::prefix('music')->name('music.')->group(function () {
        Route::get('/', [MusicController::class, 'index'])->name('index');
        Route::post('/upload', [MusicController::class, 'upload'])->name('upload');
        Route::post('/add-to-playlist', [MusicController::class, 'addToPlaylist'])->name('add-to-playlist');
        Route::post('/update-metadata', [MusicController::class, 'updateMetadata'])->name('update-metadata');
        Route::post('/delete', [MusicController::class, 'delete'])->name('delete');
        Route::get('/{categoryUid}', [MusicController::class, 'show'])->name('show');
    });

    // Notes
    Route::get('/notes', [NoteController::class, 'index'])->name('notes.index');
    Route::post('/notes/store', [NoteController::class, 'store'])->name('notes.store');
    Route::post('/notes/update', [NoteController::class, 'update'])->name('notes.update');
    Route::post('/notes/delete', [NoteController::class, 'delete'])->name('notes.delete');
    Route::get('/notes/{categoryOrNoteUid}', [NoteController::class, 'show'])->name('notes.show');

    // Bookmarks
    Route::prefix('bookmarks')->name('bookmarks.')->group(function () {
        Route::get('/', [BookmarkController::class, 'index'])->name('index');
        Route::post('/store', [BookmarkController::class, 'store'])->name('store');
        Route::post('/move', [BookmarkController::class, 'move'])->name('move');
        Route::post('/delete', [BookmarkController::class, 'delete'])->name('delete');
        Route::post('/restore-last-deleted', [BookmarkController::class, 'restoreLastDeleted'])->name('restore-last-deleted');
        Route::get('/{categoryUid}', [BookmarkController::class, 'show'])->name('show');
    });

    // Keys
    Route::prefix('keys')->name('keys.')->group(function () {
        Route::get('/', [KeyController::class, 'index'])->name('index');
        Route::post('/store', [KeyController::class, 'store'])->name('store');
        Route::post('/update', [KeyController::class, 'update'])->name('update');
        Route::post('/delete', [KeyController::class, 'delete'])->name('delete');
        Route::get('/{categoryOrKeyUid}', [KeyController::class, 'show'])->name('show');

        Route::get('/vault/status', [KeyController::class, 'vaultStatus'])->name('vault.status');
        Route::post('/vault/unlock', [KeyController::class, 'vaultUnlock'])->name('vault.unlock');
    });

    // Contacts
    Route::prefix('contacts')->name('contacts.')->group(function () {
        Route::get('/', [ContactController::class, 'index'])->name('index');
        Route::post('/store', [ContactController::class, 'store'])->name('store');
        Route::post('/update', [ContactController::class, 'update'])->name('update');
        Route::post('/move', [ContactController::class, 'move'])->name('move');
        Route::post('/delete', [ContactController::class, 'delete'])->name('delete');
        Route::get('/{categoryOrContactUid}', [ContactController::class, 'show'])->name('show');
    });

    // Index
    Route::prefix('index')->name('index.')->group(function () {
        Route::get('/', [IndexController::class, 'index'])->name('index');
        Route::post('/pull-data', [IndexController::class, 'pullData'])->name('pull-data');
        Route::post('/archive-index-item', [IndexController::class, 'archiveIndexItem'])->name('archive-index-item');
        Route::post('/archive-all-index-items', [IndexController::class, 'archiveAllIndexItems'])->name('archive-all-index-items');
        Route::get('/{categoryUid}', [IndexController::class, 'show'])->name('show');
    });

    // Downloads
    Route::prefix('downloads')->name('downloads.')->group(function () {
        Route::get('/', [DownloadController::class, 'index'])->name('index');
        Route::post('/queue', [DownloadController::class, 'queue'])->name('queue');
        Route::post('/cancel', [DownloadController::class, 'cancel'])->name('cancel');
        Route::post('/restart', [DownloadController::class, 'restart'])->name('restart');
        Route::post('/delete', [DownloadController::class, 'delete'])->name('delete');
        Route::get('/{categoryUid}', [DownloadController::class, 'show'])->name('show');
    });

    // Settings
    Route::prefix('settings')->name('settings.')->group(function () {
        Route::get('/', [SettingController::class, 'index'])->name('index');
        Route::post('/update', [SettingController::class, 'update'])->name('update');
        Route::post('/update-multiple', [SettingController::class, 'updateMultiple'])->name('update-multiple');
        Route::get('/sync-files-from-disk', [SettingController::class, 'syncFilesFromDisk'])->name('sync-files-from-disk');
    });
});


// XAi
Route::prefix('xai')->name('xai.')->group(function () {
    Route::get('/', [XAiController::class, 'index'])->name('index');
    Route::post('/generate-image', [XAiController::class, 'generateImage'])->name('generate-image');
    Route::post('/generate-video', [XAiController::class, 'generateVideo'])->name('generate-video');
    Route::get('/{categoryUid}', [XAiController::class, 'show'])->name('show');
});

// KlingAI
Route::get('/klingai', function() {
    return view('klingai');
});

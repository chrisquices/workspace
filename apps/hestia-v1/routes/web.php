<?php

use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\BookmarkController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DownloadController;
use App\Http\Controllers\DriveController;
use App\Http\Controllers\FileController;
use App\Http\Controllers\FileEncrypterController;
use App\Http\Controllers\GalleryController;
use App\Http\Controllers\ImageConverterController;
use App\Http\Controllers\IndexController;
use App\Http\Controllers\KeyController;
use App\Http\Controllers\MusicController;
use App\Http\Controllers\NoteController;
use App\Http\Controllers\PersonController;
use App\Http\Controllers\PreferenceController;
use App\Http\Controllers\ResumeController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\TheaterController;
use App\Http\Controllers\ThumbController;
use App\Http\Controllers\VideoConverterController;
use Illuminate\Support\Facades\Route;

Route::get('/login', [LoginController::class, 'index'])->name('login');
Route::post('/login', [LoginController::class, 'store'])->name('login.store')->middleware('throttle:login');

Route::middleware('auth')->group(function () {

    Route::get('/', [DashboardController::class, 'redirectToDashboard'])->name('index');

    Route::prefix('dashboard')->name('dashboard.')->group(function () {
        Route::get('/', [DashboardController::class, 'index'])->name('index');
    });

    Route::post('/logout', [LoginController::class, 'destroy'])->name('logout');

    // region --- Preferences ------------------------------------------------------------------------------------------
    Route::prefix('preferences')->name('preferences.')->group(function () {
        Route::post('/update', [PreferenceController::class, 'update'])->name('update');
    });
    // endregion

    // region --- Files ------------------------------------------------------------------------------------------------
    Route::prefix('files')->name('files.')->group(function () {
        Route::get('/{uid}/info', [FileController::class, 'info'])->name('info')->withoutMiddleware([\App\Http\Middleware\HandleInertiaRequests::class]);
        Route::get('/{uid}/stream', [FileController::class, 'stream'])->name('stream')->withoutMiddleware([\App\Http\Middleware\HandleInertiaRequests::class]);
        Route::get('/{uid}/download', [FileController::class, 'download'])->name('download')->withoutMiddleware([\App\Http\Middleware\HandleInertiaRequests::class]);

        Route::post('/update-thumb', [FileController::class, 'updateThumb'])->name('update-thumb');
        Route::post('/delete-thumb', [FileController::class, 'deleteThumb'])->name('delete-thumb');
    });
    // endregion

    // region --- Thumbs -----------------------------------------------------------------------------------------------
    Route::prefix('thumbs')->name('thumbs.')->group(function () {
        Route::get('/{uid}', [ThumbController::class, 'show'])->name('show');
    });
    // endregion

    // region --- Categories -------------------------------------------------------------------------------------------
    Route::prefix('categories')->name('categories.')->group(function () {
        Route::post('/store', [CategoryController::class, 'store'])->name('store');
        Route::post('/update', [CategoryController::class, 'update'])->name('update');
        Route::post('/reorder', [CategoryController::class, 'reorder'])->name('reorder');
        Route::post('/update-view', [CategoryController::class, 'updateView'])->name('update-view');
        Route::post('/delete', [CategoryController::class, 'delete'])->name('delete');
    });
    // endregion

    // region --- Drive ------------------------------------------------------------------------------------------------
    Route::prefix('drive')->name('drive.')->group(function () {
        Route::get('/', [DriveController::class, 'index'])->name('index');
        Route::post('/new-folder', [DriveController::class, 'newFolder'])->name('new-folder');
        Route::post('/upload', [DriveController::class, 'upload'])->name('upload');
        Route::post('/rename', [DriveController::class, 'rename'])->name('rename');
        Route::post('/move', [DriveController::class, 'move'])->name('move');
        Route::post('/delete', [DriveController::class, 'delete'])->name('delete');
        Route::post('/check-if-folder-exists', [DriveController::class, 'checkIfFolderExists'])->name('check-if-folder-exists');
        Route::get('/{categoryUid}', [DriveController::class, 'show'])->name('show');
    });
    // endregion

    // region --- Music ------------------------------------------------------------------------------------------------
    Route::prefix('music')->name('music.')->group(function () {
        Route::get('/', [MusicController::class, 'index'])->name('index');
        Route::post('/upload', [MusicController::class, 'upload'])->name('upload');
        Route::post('/add-to-playlist', [MusicController::class, 'addToPlaylist'])->name('add-to-playlist');
        Route::post('/update-metadata', [MusicController::class, 'updateMetadata'])->name('update-metadata');
        Route::post('/delete', [MusicController::class, 'delete'])->name('delete');
        Route::get('/{categoryUid}', [MusicController::class, 'show'])->name('show');
    });
    // endregion

    // region --- Notes ------------------------------------------------------------------------------------------------
    Route::prefix('notes')->name('notes.')->group(function () {
        Route::get('/', [NoteController::class, 'index'])->name('index');
        Route::post('/store', [NoteController::class, 'store'])->name('store');
        Route::post('/update', [NoteController::class, 'update'])->name('update');
        Route::post('/delete', [NoteController::class, 'delete'])->name('delete');
        Route::get('/{categoryOrNoteUid}', [NoteController::class, 'show'])->name('show');
    });
    // endregion

    // region --- Keys -------------------------------------------------------------------------------------------------
    Route::prefix('keys')->name('keys.')->group(function () {
        Route::get('/', [KeyController::class, 'index'])->name('index');
        Route::post('/store', [KeyController::class, 'store'])->name('store');
        Route::post('/update', [KeyController::class, 'update'])->name('update');
        Route::post('/delete', [KeyController::class, 'delete'])->name('delete');
        Route::get('/{categoryOrKeyUid}', [KeyController::class, 'show'])->name('show');

        Route::get('/vault/status', [KeyController::class, 'vaultStatus'])->name('vault.status');
        Route::post('/vault/unlock', [KeyController::class, 'vaultUnlock'])->name('vault.unlock');
    });
    // endregion

    // region --- People -----------------------------------------------------------------------------------------------
    Route::prefix('people')->name('people.')->group(function () {
        Route::get('/', [PersonController::class, 'index'])->name('index');
        Route::post('/store', [PersonController::class, 'store'])->name('store');
        Route::post('/update', [PersonController::class, 'update'])->name('update');
        Route::post('/move', [PersonController::class, 'move'])->name('move');
        Route::post('/delete', [PersonController::class, 'delete'])->name('delete');
        Route::get('/{categoryOrPersonUid}', [PersonController::class, 'show'])->name('show');
    });
    // endregion

    // region --- Bookmarks --------------------------------------------------------------------------------------------
    Route::prefix('bookmarks')->name('bookmarks.')->group(function () {
        Route::get('/', [BookmarkController::class, 'index'])->name('index');
        Route::post('/store', [BookmarkController::class, 'store'])->name('store');
        Route::post('/move', [BookmarkController::class, 'move'])->name('move');
        Route::post('/delete', [BookmarkController::class, 'delete'])->name('delete');
        Route::post('/restore-last-deleted', [BookmarkController::class, 'restoreLastDeleted'])->name('restore-last-deleted');
        Route::get('/{categoryUid}', [BookmarkController::class, 'show'])->name('show');
    });
    // endregion

    // region --- Index ------------------------------------------------------------------------------------------------
    Route::prefix('index')->name('index.')->group(function () {
        Route::get('/', [IndexController::class, 'index'])->name('index');
        Route::post('/pull-data', [IndexController::class, 'pullData'])->name('pull-data');
        Route::post('/archive-index-section-item', [IndexController::class, 'archiveIndexSectionItem'])->name('archive-index-section-item');
        Route::post('/archive-all-index-section-items', [IndexController::class, 'archiveAllIndexSectionItems'])->name('archive-all-index-section-items');
        Route::post('/index-sections/update', [IndexController::class, 'updateIndexSection'])->name('index-sections.update');
        Route::get('/{indexSectionUid}', [IndexController::class, 'show'])->name('show');
    });
    // endregion

    // region --- Downloads --------------------------------------------------------------------------------------------
    Route::prefix('downloads')->name('downloads.')->group(function () {
        Route::get('/', [DownloadController::class, 'index'])->name('index');
        Route::post('/queue', [DownloadController::class, 'queue'])->name('queue');
        Route::post('/cancel', [DownloadController::class, 'cancel'])->name('cancel');
        Route::post('/restart', [DownloadController::class, 'restart'])->name('restart');
        Route::post('/delete', [DownloadController::class, 'delete'])->name('delete');
    });
    // endregion

    // region --- Settings ---------------------------------------------------------------------------------------------
    Route::prefix('settings')->name('settings.')->group(function () {
        Route::get('/', [SettingController::class, 'index'])->name('index');
        Route::get('/sync-files-from-disk', [SettingController::class, 'syncFilesFromDisk'])->name('sync-files-from-disk');
    });
    // endregion
});

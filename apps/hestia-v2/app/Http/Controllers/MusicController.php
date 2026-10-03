<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\CategoryHelper;
use App\Helpers\MusicHelper;
use App\Http\Requests\Music\AddToPlaylistRequest;
use App\Http\Requests\Music\DeleteRequest;
use App\Http\Requests\Music\UpdateMetadataRequest;
use App\Http\Requests\Music\UploadRequest;
use App\Services\CategoryService;
use App\Services\FileService;
use App\Services\MusicService;
use Inertia\Inertia;

class MusicController extends Controller
{
    public function index()
    {
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::Music);

        return redirect()->route('music.show', $defaultCategoryUid);
    }

    public function upload(UploadRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::uploadFile(
            file: $request->file('file'),
            categoryUid: $validated['categoryUid'],
            targetFolderUid: $validated['targetFolderUid'] ?? null,
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        $meta = MusicHelper::extractMetadata($result['uid']);

        MusicService::updateMetadata(
            musicItemUid: $result['uid'],
            title: $meta['title'],
            artist: $meta['artist'],
            album: $meta['album'],
            year: $meta['year'],
            trackNumber: $meta['trackNumber'],
            genre: $meta['genre'],
            comment: $meta['comment'],
            duration: $meta['duration'],
            albumArt: $meta['albumArt']['data'] ?? null,
        );

        return back()->with('success', $result['message']);
    }

    public function addToPlaylist(AddToPlaylistRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::copyFile(
            uid: $validated['musicItemUid'],
            targetCategoryUid: $validated['targetPlaylistUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function updateMetadata(UpdateMetadataRequest $request)
    {
        $validated = $request->validated();

        $result = MusicService::updateMetadata(
            musicItemUid: $validated['musicItemUid'],
            title: $validated['title'] ?? null,
            artist: $validated['artist'] ?? null,
            album: $validated['album'] ?? null,
            year: $validated['year'] ?? null,
            trackNumber: $validated['trackNumber'] ?? null,
            genre: $validated['genre'] ?? null,
            comment: $validated['comment'] ?? null,
            duration: $validated['duration'] ?? null,
            albumArt: $request->file('albumArt'),
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::deleteFile(
            fileUid: $validated['musicItemUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid(Module::Music, $categoryUid);

        if (! $isValidCategory) {
            return redirect()->route('music.index');
        }

        $categories = CategoryService::getCategories(Module::Music);
        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $categoryUid);
        $musicItems = MusicService::getMusicItems($categoryUid);
        $musicSettings = MusicService::getMusicSettings();

        return Inertia::render('Music/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'musicItems' => $musicItems,
            'musicSettings' => $musicSettings,
        ]);
    }
}

<?php

namespace App\Http\Controllers;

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
        $categories = CategoryService::getCategoriesByModule('music');

        $default = collect($categories)->firstWhere('is_default', true) ?? $categories[0];

        return redirect()->route('music.show', $default['uid']);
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

        $meta = MusicService::extractMetadata($result['uid']);

        MusicService::updateMetadata(
            uid: $result['uid'],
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

        $meta = MusicService::extractMetadata($validated['musicItemUid']);
        MusicService::updateMetadata(
            uid: $result['uid'],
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

    public function updateMetadata(UpdateMetadataRequest $request)
    {
        $validated = $request->validated();

        $result = MusicService::updateMetadata(
            uid: $validated['uid'],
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
            uid: $validated['musicItemUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid($categoryUid);

        if (! $isValidCategory) {
            return redirect()->route('music.index');
        }

        $selectedCategory = CategoryService::getCategoryByUidOrFileUid($categoryUid);
        $sidebarItems = FileService::getSidebarItems('music');
        $breadcrumbs = FileService::getBreadcrumbs($sidebarItems, $categoryUid);
        $musicItems = FileService::getModuleItems($categoryUid);
        $musicPreferences = MusicService::getMusicPreferences();

        return Inertia::render('Music/Index', [
            'sidebarItems' => $sidebarItems,
            'breadcrumbs' => $breadcrumbs,
            'selectedCategory' => $selectedCategory,
            'musicItems' => $musicItems,
            'musicPreferences' => $musicPreferences,
        ]);
    }
}

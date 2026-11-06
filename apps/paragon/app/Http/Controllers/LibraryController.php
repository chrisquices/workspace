<?php

namespace App\Http\Controllers;

use App\Http\Requests\Library\IndexLibraryRequest;
use App\Http\Resources\File\FileResource;
use App\Services\FileService;
use Inertia\Inertia;
use Inertia\Response;

class LibraryController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function index(IndexLibraryRequest $request): Response
    {

        $user = $request->user();

        $currentFolder = $request->validated(key: 'folder');
        $sortBy = $request->validated(key: 'sortBy', default: 'created_at');
        $sortDirection = $request->validated(key: 'sortDirection', default: 'desc');

        $filesRaw = $this->fileService->getFiles(userId: $user->id, parentUid: $currentFolder, sortBy: $sortBy, sortDirection: $sortDirection);
        $libraryItems = FileResource::collection(resource: $filesRaw)->resolve();

        $foldersRaw = $this->fileService->getFolders(userId: $user->id);
        $folders = FileResource::collection(resource: $foldersRaw)->resolve();

        $folderPathRaw = $this->fileService->getFolderPath(userId: $user->id, uid: $currentFolder);
        $folderPath = FileResource::collection(resource: $folderPathRaw)->resolve();

        return Inertia::render(component: 'Library/Index', props: [
            'libraryItems' => $libraryItems,
            'folders' => $folders,
            'currentFolder' => $currentFolder,
            'folderPath' => $folderPath,
            'sortBy' => $sortBy,
            'sortDirection' => $sortDirection,
        ]);
    }
}

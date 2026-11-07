<?php

namespace App\Http\Controllers;

use App\Helpers\LibraryHelper;
use App\Http\Requests\Library\IndexLibraryRequest;
use App\Http\Resources\File\FileResource;
use App\Http\Resources\File\TrashFileResource;
use App\Services\FileService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LibraryController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function index(IndexLibraryRequest $request): Response
    {

        $user = $request->user();

        $currentFolder = $request->validated(key: 'folder');
        $search = $request->validated(key: 'search') ?? '';
        $sortBy = $request->validated(key: 'sortBy', default: 'created_at');
        $sortDirection = $request->validated(key: 'sortDirection', default: 'desc');

        $libraryItems = Inertia::defer(callback: function () use ($user, $currentFolder, $search): array {
            $filesRaw = $this->fileService->getFiles(userId: $user->id, parentUid: $currentFolder, search: $search);

            return FileResource::collection(resource: $filesRaw)->resolve();
        });

        $foldersRaw = $this->fileService->getFolders(userId: $user->id);
        $folders = FileResource::collection(resource: $foldersRaw)->resolve();

        $folderPathRaw = $this->fileService->getFolderPath(userId: $user->id, uid: $currentFolder);
        $folderPath = FileResource::collection(resource: $folderPathRaw)->resolve();

        $breadcrumbs = LibraryHelper::generateBreadcrumbs(folderPath: $folderPath);

        return Inertia::render(component: 'Library/Index', props: [
            'libraryItems' => $libraryItems,
            'search' => $search,
            'folders' => $folders,
            'currentFolder' => $currentFolder,
            'folderPath' => $folderPath,
            'breadcrumbs' => $breadcrumbs,
            'sortBy' => $sortBy,
            'sortDirection' => $sortDirection,
        ]);
    }

    public function trash(Request $request): Response
    {
        $user = $request->user();
        $items = $this->fileService->getTrash(userId: $user->id);

        return Inertia::render(component: 'Library/Trash', props: [
            'items' => TrashFileResource::collection(resource: $items)->resolve(request: $request),
        ]);
    }
}

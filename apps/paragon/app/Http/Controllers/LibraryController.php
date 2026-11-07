<?php

namespace App\Http\Controllers;

use App\Helpers\LibraryHelper;
use App\Http\Requests\Library\IndexLibraryRequest;
use App\Http\Resources\File\FileResource;
use App\Services\FileService;
use Inertia\Inertia;
use Inertia\Response;
use Inertia\Support\Header;

class LibraryController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function index(IndexLibraryRequest $request): Response
    {
        return $this->renderLibrary(request: $request, isTrash: false);
    }

    public function trash(IndexLibraryRequest $request): Response
    {
        return $this->renderLibrary(request: $request, isTrash: true);
    }

    private function renderLibrary(IndexLibraryRequest $request, bool $isTrash): Response
    {
        $user = $request->user();

        $currentFolder = $isTrash ? null : $request->validated(key: 'folder');
        $search = $request->validated(key: 'search') ?? '';
        $sortBy = $request->validated(key: 'sortBy', default: 'created_at');
        $sortDirection = $request->validated(key: 'sortDirection', default: 'desc');

        $loadLibraryItems = function () use ($user, $currentFolder, $search, $isTrash): array {
            $filesRaw = $isTrash
                ? $this->fileService->getTrash(userId: $user->id, search: $search)
                : $this->fileService->getFiles(userId: $user->id, parentUid: $currentFolder, search: $search);

            return FileResource::collection(resource: $filesRaw)->resolve();
        };

        $foldersRaw = $this->fileService->getFolders(userId: $user->id);
        $folders = FileResource::collection(resource: $foldersRaw)->resolve();

        $folderPathRaw = $this->fileService->getFolderPath(userId: $user->id, uid: $currentFolder);
        $folderPath = FileResource::collection(resource: $folderPathRaw)->resolve();

        $breadcrumbs = LibraryHelper::generateBreadcrumbs(folderPath: $folderPath, isTrash: $isTrash);

        return Inertia::render(component: 'Library/Index', props: [
            'libraryItems' => $request->headers->has(Header::INERTIA)
                ? $loadLibraryItems
                : Inertia::defer(callback: $loadLibraryItems),
            'search' => $search,
            'folders' => $folders,
            'currentFolder' => $currentFolder,
            'isTrash' => $isTrash,
            'folderPath' => $folderPath,
            'breadcrumbs' => $breadcrumbs,
            'sortBy' => $sortBy,
            'sortDirection' => $sortDirection,
        ]);
    }
}

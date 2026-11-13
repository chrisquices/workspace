<?php

namespace App\Http\Controllers;

use App\Helpers\LibraryHelper;
use App\Http\Requests\Library\IndexLibraryRequest;
use App\Http\Resources\File\FileResource;
use App\Http\Resources\Library\FolderResource;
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
        $types = $request->validated(key: 'types', default: []);

        $loadLibraryItems = function () use ($user, $currentFolder, $search, $isTrash, $sortBy, $sortDirection, $types): array {
            if ($isTrash) {
                $filesRaw = $this->fileService->getTrash(userId: $user->id, search: $search);
            } else {
                $filesRaw = $this->fileService->getFiles(userId: $user->id, parentUid: $currentFolder, search: $search);
            }

            return LibraryHelper::filterItems(items: FileResource::collection(resource: $filesRaw)->resolve(), types: $types, sortBy: $sortBy, sortDirection: $sortDirection);
        };

        $foldersRaw = $this->fileService->getFolders(userId: $user->id);
        $folders = FolderResource::collection(resource: $foldersRaw)->resolve();

        $folderPathRaw = $this->fileService->getFolderPath(userId: $user->id, uid: $currentFolder);
        $folderPath = FileResource::collection(resource: $folderPathRaw)->resolve();

        $breadcrumbs = LibraryHelper::generateBreadcrumbs(folderPath: $folderPath, isTrash: $isTrash);

        $items = $request->headers->has(key: Header::INERTIA)
            ? $loadLibraryItems
            : Inertia::defer(callback: $loadLibraryItems);

        return Inertia::render(component: 'Library/Index5', props: [
            'items' => $items,
            'search' => $search,
            'folders' => $folders,
            'isTrash' => $isTrash,
            'selectedFolder' => $isTrash ? [
                [
                    'uid' => 'trash',
                    'name' => 'Trash',
                    'children' => [],
                ],
            ] : $folderPath,
            'breadcrumbs' => $breadcrumbs,
            'sortBy' => $sortBy,
            'sortDirection' => $sortDirection,
        ]);
    }
}

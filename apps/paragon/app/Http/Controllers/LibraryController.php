<?php

namespace App\Http\Controllers;

use App\Helpers\LibraryHelper;
use App\Http\Requests\Library\IndexLibraryRequest;
use App\Http\Requests\Library\StoreLibraryRequest;
use App\Http\Requests\Library\UpdateLibraryRequest;
use App\Http\Resources\File\FileResource;
use App\Http\Resources\Library\FolderResource;
use App\Http\Resources\Library\LibraryResource;
use App\Services\FileService;
use App\Services\LibraryService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Inertia\Support\Header;

class LibraryController extends Controller
{
    public function __construct(private readonly FileService $fileService, private readonly LibraryService $libraryService) {}

    public function index(IndexLibraryRequest $request, string $uid): Response
    {
        return $this->renderLibrary(request: $request, uid: $uid, isTrash: false);
    }

    public function trash(IndexLibraryRequest $request, string $uid): Response
    {
        return $this->renderLibrary(request: $request, uid: $uid, isTrash: true);
    }

    public function store(StoreLibraryRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $library = $this->libraryService->store(userId: $request->user()->id, name: $data['name'], allowedExtensions: $data['allowed_extensions']);

        return to_route('library.index', ['uid' => $library->uid]);
    }

    public function update(UpdateLibraryRequest $request, string $uid): RedirectResponse
    {
        $data = $request->validated();
        $this->libraryService->update(userId: $request->user()->id, uid: $uid, name: $data['name'], allowedExtensions: $data['allowed_extensions']);

        return back();
    }

    private function renderLibrary(IndexLibraryRequest $request, string $uid, bool $isTrash): Response
    {
        $user = $request->user();
        $libraryRaw = $this->libraryService->getLibrary(userId: $user->id, uid: $uid);
        Gate::authorize('view', $libraryRaw);
        $library = LibraryResource::make($libraryRaw)->resolve();

        $currentFolder = $isTrash ? null : $request->validated(key: 'folder');
        $search = $request->validated(key: 'search') ?? '';
        $sortBy = $request->validated(key: 'sortBy', default: 'created_at');
        $sortDirection = $request->validated(key: 'sortDirection', default: 'desc');
        $types = $request->validated(key: 'types', default: []);

        $loadLibraryItems = function () use ($user, $libraryRaw, $currentFolder, $search, $isTrash, $sortBy, $sortDirection, $types): array {
            if ($isTrash) {
                $filesRaw = $this->fileService->getTrash(userId: $user->id, libraryId: $libraryRaw->id, search: $search);
            } else {
                $filesRaw = $this->fileService->getFiles(userId: $user->id, libraryId: $libraryRaw->id, parentUid: $currentFolder, search: $search);
            }

            return LibraryHelper::filterItems(items: FileResource::collection(resource: $filesRaw)->resolve(), types: $types, sortBy: $sortBy, sortDirection: $sortDirection);
        };

        $foldersRaw = $this->fileService->getFolders(userId: $user->id, libraryId: $libraryRaw->id);
        $folders = FolderResource::collection(resource: $foldersRaw)->resolve();

        $folderPathRaw = $this->fileService->getFolderPath(userId: $user->id, libraryId: $libraryRaw->id, uid: $currentFolder);
        $folderPath = FileResource::collection(resource: $folderPathRaw)->resolve();

        $breadcrumbs = LibraryHelper::generateBreadcrumbs(folderPath: $folderPath, libraryUid: $uid, libraryName: $libraryRaw->name, isTrash: $isTrash);

        $items = $request->headers->has(key: Header::INERTIA)
            ? $loadLibraryItems
            : Inertia::defer(callback: $loadLibraryItems);

        return Inertia::render(component: 'Library/Index5', props: [
            'library' => $library,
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

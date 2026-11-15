<?php

namespace App\Http\Controllers;

use App\Helpers\SpaceHelper;
use App\Http\Requests\Spaces\IndexSpaceRequest;
use App\Http\Requests\Spaces\StoreSpaceRequest;
use App\Http\Requests\Spaces\UpdateSpaceRequest;
use App\Http\Resources\File\FileResource;
use App\Http\Resources\Spaces\CollectionResource;
use App\Http\Resources\Spaces\FolderResource;
use App\Http\Resources\Spaces\SpaceResource;
use App\Services\CollectionService;
use App\Services\FileService;
use App\Services\SpaceService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Inertia\Support\Header;

class SpaceController extends Controller
{
    public function __construct(private readonly FileService $fileService, private readonly SpaceService $spaceService, private readonly CollectionService $collectionService) {}

    public function index(IndexSpaceRequest $request, string $uid): Response
    {
        return $this->renderSpace(request: $request, uid: $uid, isTrash: false);
    }

    public function trash(IndexSpaceRequest $request, string $uid): Response
    {
        return $this->renderSpace(request: $request, uid: $uid, isTrash: true);
    }

    public function store(StoreSpaceRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $space = $this->spaceService->store(userId: $request->user()->id, name: $data['name'], allowedExtensions: $data['allowed_extensions']);

        return to_route('spaces.index', ['uid' => $space->uid]);
    }

    public function update(UpdateSpaceRequest $request, string $uid): RedirectResponse
    {
        $data = $request->validated();
        $this->spaceService->update(userId: $request->user()->id, uid: $uid, name: $data['name'], allowedExtensions: $data['allowed_extensions']);

        return back();
    }

    private function renderSpace(IndexSpaceRequest $request, string $uid, bool $isTrash): Response
    {
        $user = $request->user();
        $spaceRaw = $this->spaceService->getSpace(userId: $user->id, uid: $uid);
        Gate::authorize('view', $spaceRaw);
        $space = SpaceResource::make($spaceRaw)->resolve();

        $currentFolder = $isTrash ? null : $request->validated(key: 'folder');
        $collectionUid = $isTrash ? null : $request->validated(key: 'collection');
        $collectionRaw = null;
        if ($currentFolder !== null) {
            $collectionRaw = $this->fileService->getFolderCollection($user->id, $spaceRaw->id, $currentFolder, $collectionUid);
        } elseif ($collectionUid !== null) {
            $collectionRaw = $this->collectionService->getCollection($user->id, $spaceRaw->id, $collectionUid);
        }
        $collection = $collectionRaw === null ? null : CollectionResource::make($collectionRaw)->resolve();
        $collections = CollectionResource::collection($this->collectionService->getCollections($user->id, $spaceRaw->id))->resolve();
        $search = $request->validated(key: 'search') ?? '';
        $sortBy = $request->validated(key: 'sortBy', default: 'created_at');
        $sortDirection = $request->validated(key: 'sortDirection', default: 'desc');
        $types = $request->validated(key: 'types', default: []);

        $loadSpaceItems = function () use ($user, $spaceRaw, $collectionRaw, $currentFolder, $search, $isTrash, $sortBy, $sortDirection, $types): array {
            if ($isTrash) {
                $filesRaw = $this->fileService->getTrash(userId: $user->id, spaceId: $spaceRaw->id, search: $search);
            } else {
                $filesRaw = $this->fileService->getFiles(userId: $user->id, spaceId: $spaceRaw->id, collectionId: $collectionRaw?->id, parentUid: $currentFolder, search: $search);
            }

            return SpaceHelper::filterItems(items: FileResource::collection(resource: $filesRaw)->resolve(), types: $types, sortBy: $sortBy, sortDirection: $sortDirection);
        };

        $foldersRaw = $this->fileService->getFolders(userId: $user->id, spaceId: $spaceRaw->id);
        $folders = FolderResource::collection(resource: $foldersRaw)->resolve();

        $folderPathRaw = $this->fileService->getFolderPath(userId: $user->id, spaceId: $spaceRaw->id, collectionId: $collectionRaw?->id, uid: $currentFolder);
        $folderPath = FileResource::collection(resource: $folderPathRaw)->resolve();

        $breadcrumbs = SpaceHelper::generateBreadcrumbs(folderPath: $folderPath, spaceUid: $uid, spaceName: $spaceRaw->name, collectionUid: $collectionRaw?->uid, collectionName: $collectionRaw?->name, isTrash: $isTrash);

        $items = $request->headers->has(key: Header::INERTIA)
            ? $loadSpaceItems
            : Inertia::defer(callback: $loadSpaceItems);

        return Inertia::render(component: 'Spaces/Index5', props: [
            'space' => $space,
            'collections' => $collections,
            'collection' => $collection,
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

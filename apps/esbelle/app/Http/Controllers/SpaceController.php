<?php

namespace App\Http\Controllers;

use App\Helpers\SpaceHelper;
use App\Http\Requests\Spaces\DeleteSpaceRequest;
use App\Http\Requests\Spaces\ShowSpaceRequest;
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
use InvalidArgumentException;

class SpaceController extends Controller
{
    public function __construct(private readonly FileService $fileService, private readonly SpaceService $spaceService, private readonly CollectionService $collectionService)
    {
    }

    public function index(): never
    {
        abort(404);
    }

    public function store(StoreSpaceRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $space = $this->spaceService->store(userId: $request->user()->id, name: $data['name'], allowedExtensions: $data['allowed_extensions']);

        return to_route('spaces.show', ['uid' => 'sp-' . $space->uid]);
    }

    public function update(UpdateSpaceRequest $request, string $uid): RedirectResponse
    {
        $data = $request->validated();
        $this->spaceService->update(userId: $request->user()->id, uid: $uid, name: $data['name'], allowedExtensions: $data['allowed_extensions']);

        return back();
    }

    public function delete(DeleteSpaceRequest $request, string $uid): RedirectResponse
    {
        try {
            $this->spaceService->delete(userId: $request->user()->id, uid: $uid);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(['space' => $exception->getMessage()]);
        }

        $spaceRaw = $this->spaceService->getSpaces(userId: $request->user()->id)->first();

        if ($spaceRaw === null) {
            return to_route('dashboard.index');
        }

        return to_route('spaces.show', ['uid' => 'sp-' . $spaceRaw->uid]);
    }

    public function show(ShowSpaceRequest $request, string $uid): Response
    {
        $user = $request->user();
        $isTrash = $request->routeIs('spaces.trash');

        $filters = [
            'search' => $request->validated(key: 'search') ?? '',
            'sortBy' => $request->validated(key: 'sortBy', default: 'created_at'),
            'sortDirection' => $request->validated(key: 'sortDirection', default: 'desc'),
            'types' => $request->validated(key: 'types', default: []),
        ];

        switch (SpaceHelper::getPrefix(uid: $uid)) {
            case 'sp':
                $selectedFolderRaw = null;
                $selectedFolder = null;

                $selectedCollectionRaw = null;
                $selectedCollection = null;

                $selectedSpaceRaw = $this->spaceService->getSpace(userId: $user->id, uid: $uid);
                $selectedSpace = SpaceResource::make($selectedSpaceRaw)->resolve();

                $spacesRaw = $this->spaceService->getSpaces(userId: $user->id);
                $spaces = SpaceResource::collection($spacesRaw)->resolve();

                $collectionsRaw = $this->collectionService->getCollections(userId: $user->id, spaceId: $selectedSpaceRaw->id);
                $collections = CollectionResource::collection($collectionsRaw)->resolve();

                $foldersRaw = $this->fileService->getFolders(userId: $user->id, spaceId: $selectedSpaceRaw->id);
                $folders = FolderResource::collection($foldersRaw)->resolve();

                $itemsRaw = $isTrash
                    ? $this->fileService->getTrash(
                        userId: $user->id,
                        spaceId: $selectedSpaceRaw->id,
                        search: $filters['search'],
                        types: $filters['types'],
                        sortBy: $filters['sortBy'],
                        sortDirection: $filters['sortDirection'],
                    )
                    : [];
                $items = FileResource::collection($itemsRaw)->resolve();

                break;

            case 'co':
                $selectedFolderRaw = null;
                $selectedFolder = null;

                $selectedCollectionRaw = $this->collectionService->getCollection(userId: $user->id, uid: $uid);
                $selectedCollection = CollectionResource::make($selectedCollectionRaw)->resolve();

                $selectedSpaceRaw = $selectedCollectionRaw->space;
                $selectedSpace = SpaceResource::make($selectedSpaceRaw)->resolve();

                $spacesRaw = $this->spaceService->getSpaces(userId: $user->id);
                $spaces = SpaceResource::collection($spacesRaw)->resolve();

                $collectionsRaw = $this->collectionService->getCollections(userId: $user->id, spaceId: $selectedSpaceRaw->id);
                $collections = CollectionResource::collection($collectionsRaw)->resolve();

                $foldersRaw = $this->fileService->getFolders(userId: $user->id, spaceId: $selectedSpaceRaw->id);
                $folders = FolderResource::collection($foldersRaw)->resolve();

                $itemsRaw = $this->fileService->getFiles(
                    userId: $user->id,
                    spaceId: $selectedSpaceRaw->id,
                    collectionId: $selectedCollectionRaw->id,
                    search: $filters['search'],
                    types: $filters['types'],
                    sortBy: $filters['sortBy'],
                    sortDirection: $filters['sortDirection'],
                );
                $items = FileResource::collection($itemsRaw)->resolve();

                break;

            case 'fo':
                $selectedFolderRaw = $this->fileService->getFolder(userId: $user->id, uid: $uid);
                $selectedFolder = FileResource::make($selectedFolderRaw)->resolve();

                $selectedCollectionRaw = $selectedFolderRaw->collection;
                $selectedCollection = CollectionResource::make($selectedCollectionRaw)->resolve();

                $selectedSpaceRaw = $selectedCollectionRaw->space;
                $selectedSpace = SpaceResource::make($selectedSpaceRaw)->resolve();

                $spacesRaw = $this->spaceService->getSpaces(userId: $user->id);
                $spaces = SpaceResource::collection($spacesRaw)->resolve();

                $collectionsRaw = $this->collectionService->getCollections(userId: $user->id, spaceId: $selectedSpaceRaw->id);
                $collections = CollectionResource::collection($collectionsRaw)->resolve();

                $foldersRaw = $this->fileService->getFolders(userId: $user->id, spaceId: $selectedSpaceRaw->id);
                $folders = FolderResource::collection($foldersRaw)->resolve();

                $itemsRaw = $this->fileService->getFiles(
                    userId: $user->id,
                    spaceId: $selectedSpaceRaw->id,
                    collectionId: $selectedCollectionRaw->id,
                    parentUid: $selectedFolderRaw->uid,
                    search: $filters['search'],
                    types: $filters['types'],
                    sortBy: $filters['sortBy'],
                    sortDirection: $filters['sortDirection'],
                );
                $items = FileResource::collection($itemsRaw)->resolve();

                break;
        }

        return Inertia::render(component: 'Spaces/Show', props: [
            'isTrash' => $isTrash,
            'filters' => $filters,
            'spaces' => $spaces,
            'selectedSpace' => $selectedSpace,
            'collections' => $collections,
            'selectedCollection' => $selectedCollection,
            'folders' => $folders,
            'selectedFolder' => $selectedFolder,
            'items' => $items,
        ]);
    }
}

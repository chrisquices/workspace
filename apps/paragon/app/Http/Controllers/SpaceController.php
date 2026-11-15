<?php

namespace App\Http\Controllers;

use App\Helpers\SpaceHelper;
use App\Http\Requests\Spaces\DeleteSpaceRequest;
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
use InvalidArgumentException;

class SpaceController extends Controller
{
    public function __construct(private readonly FileService $fileService, private readonly SpaceService $spaceService, private readonly CollectionService $collectionService)
    {
    }

    public function store(StoreSpaceRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $space = $this->spaceService->store(userId: $request->user()->id, name: $data['name'], allowedExtensions: $data['allowed_extensions']);

        return to_route('spaces.index', ['uid' => 'sp-' . $space->uid]);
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

        return to_route('spaces.index');
    }

    public function index(IndexSpaceRequest $request, ?string $uid = null): Response
    {
        $user = $request->user();

        $filters = [
            'search' => $request->validated(key: 'search') ?? '',
            'sortBy' => $request->validated(key: 'sortBy', default: 'created_at'),
            'sortDirection' => $request->validated(key: 'sortDirection', default: 'desc'),
            'types' => $request->validated(key: 'types', default: []),
        ];

        switch (SpaceHelper::getPrefix(uid: $uid)) {
            case null:
                return Inertia::render(component: 'Spaces/Index6');

            case 'sp':
                $collectionsRaw = null;
                $collections = null;

                $selectedSpaceRaw = $this->spaceService->getSpace(userId: $user->id, uid: $uid);
                $selectedSpace = SpaceResource::make($selectedSpaceRaw)->resolve();
                break;

            case 'co':
                $folderRaw = null;
                $folder = null;

                $collectionsRaw = $this->collectionService->getCollection(userId: $user->id, uid: $uid);
                $collections = CollectionResource::collection($this->collectionService->getCollections($user->id, $spaceRaw->id))->resolve();

                $selectedSpaceRaw = $collectionRaw->space;
                $selectedSpace = SpaceResource::make($selectedSpaceRaw)->resolve();
                break;

            case 'fo':
                $selectedFolderRaw = $this->fileService->getFolder(userId: $user->id, uid: $uid);
                $selectedFolder = FileResource::make($selectedSpaceRaw)->resolve();

                $collectionsRaw = $selectedFolder->collection;
                $collections = CollectionResource::collection($this->collectionService->getCollections($user->id, $spaceRaw->id))->resolve();

                $selectedCollection = $selectedFolder->collection;
                $selectedCollection = SpaceResource::make($selectedCollection)->resolve();

                $spacesRaw = null;
                $spaces = SpaceResource::collection($selectedSpaceRaw)->resolve();

                $selectedSpaceRaw = $selectedFolder->collection->space;
                $selectedSpace = SpaceResource::make($selectedSpaceRaw)->resolve();
                break;
        }

        return Inertia::render(component: 'Spaces/Index5', props: [
            'filters' => $filters,
            'spaces' => $spaces,
            'selectedSpace' => $selectedSpace,
            'collections' => $collections,
            'selectedCollection' => $selectedCollection,
            'folders' => $folders,
            'selectedFolder' => $selectedFolder,
        ]);
    }
}

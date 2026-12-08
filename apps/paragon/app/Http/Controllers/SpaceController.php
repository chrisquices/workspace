<?php

namespace App\Http\Controllers;

use App\Http\Requests\Spaces\DeleteSpaceRequest;
use App\Http\Requests\Spaces\ShowSpaceRequest;
use App\Http\Requests\Spaces\StoreSpaceRequest;
use App\Http\Requests\Spaces\UpdateSpaceRequest;
use App\Http\Resources\File\FileResource;
use App\Http\Resources\Spaces\CollectionResource;
use App\Http\Resources\Spaces\FolderResource;
use App\Http\Resources\Spaces\SpaceResource;
use App\Services\SpacePageService;
use App\Services\SpaceService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class SpaceController extends Controller
{
    public function __construct(private readonly SpaceService $spaceService, private readonly SpacePageService $spacePageService) {}

    public function index(): never
    {
        abort(404);
    }

    public function store(StoreSpaceRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $uid = (string) Str::uuid();
        $this->spaceService->store(userId: $user->id, name: $data['name'], allowedExtensions: $data['allowedExtensions'], uid: $uid);

        return to_route('spaces.show', [
            'uid' => 'sp-'.$uid,
        ]);
    }

    public function update(UpdateSpaceRequest $request, string $uid): RedirectResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $this->spaceService->update(userId: $user->id, uid: $uid, name: $data['name'], allowedExtensions: $data['allowedExtensions']);

        return back();
    }

    public function delete(DeleteSpaceRequest $request, string $uid): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->spaceService->delete(userId: $user->id, uid: $uid);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(provider: [
                'space' => $exception->getMessage(),
            ]);
        }

        $firstSpaceUidRaw = $this->spaceService->getFirstSpaceUid(userId: $user->id);

        if ($firstSpaceUidRaw === null) {
            return to_route('dashboard.index');
        }

        return to_route('spaces.show', [
            'uid' => 'sp-'.$firstSpaceUidRaw,
        ]);
    }

    public function show(ShowSpaceRequest $request, string $uid): Response
    {
        $user = $request->user();
        $isTrash = $request->routeIs(patterns: 'spaces.trash');

        $filters = [
            'search' => $request->validated(key: 'search') ?? '',
            'sortBy' => $request->validated(key: 'sortBy', default: 'created_at'),
            'sortDirection' => $request->validated(key: 'sortDirection', default: 'desc'),
            'types' => $request->validated(key: 'types', default: []),
        ];

        $pageDataRaw = $this->spacePageService->getPageData(userId: $user->id, uid: $uid, isTrash: $isTrash, filters: $filters);
        $selectedSpace = SpaceResource::make(resource: $pageDataRaw['spaceRaw'])->resolve();
        $selectedCollection = $pageDataRaw['collectionRaw'] === null ? null : CollectionResource::make(resource: $pageDataRaw['collectionRaw'])->resolve();
        $selectedFolder = $pageDataRaw['folderRaw'] === null ? null : FileResource::make(resource: $pageDataRaw['folderRaw'])->resolve();
        $spaces = SpaceResource::collection(resource: $pageDataRaw['spacesRaw'])->resolve();
        $collections = CollectionResource::collection(resource: $pageDataRaw['collectionsRaw'])->resolve();
        $folders = FolderResource::collection(resource: $pageDataRaw['foldersRaw'])->resolve();
        $items = FileResource::collection(resource: $pageDataRaw['itemsRaw'])->resolve();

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

    public function trash(ShowSpaceRequest $request, string $uid): Response
    {
        return $this->show(request: $request, uid: $uid);
    }
}

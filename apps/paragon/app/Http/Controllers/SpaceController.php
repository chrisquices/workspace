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
use App\Services\FileService;
use App\Services\SpaceItemUpdateService;
use App\Services\SpacePageService;
use App\Services\SpaceService;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Throwable;

class SpaceController extends Controller
{
    public function __construct(
        private readonly SpaceService $spaceService,
        private readonly SpacePageService $spacePageService,
        private readonly FileService $fileService,
    ) {}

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
        $redirectUid = 'sp-'.$uid;

        return to_route('spaces.show', [
            'uid' => $redirectUid,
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

        $redirectUid = 'sp-'.$firstSpaceUidRaw;

        return to_route('spaces.show', [
            'uid' => $redirectUid,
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
        $spaces = function () use ($pageDataRaw): array {
            $spacesRaw = $pageDataRaw['spacesRaw']();

            return SpaceResource::collection(resource: $spacesRaw)->resolve();
        };
        $collections = function () use ($pageDataRaw): array {
            $collectionsRaw = $pageDataRaw['collectionsRaw']();

            return CollectionResource::collection(resource: $collectionsRaw)->resolve();
        };
        $folders = function () use ($pageDataRaw): array {
            $foldersRaw = $pageDataRaw['foldersRaw']();

            return FolderResource::collection(resource: $foldersRaw)->resolve();
        };
        $channelName = SpaceItemUpdateService::channelName(userId: $user->id, spaceId: $pageDataRaw['spaceId']);
        $channel = new PrivateChannel(name: $channelName);
        $items = Inertia::live(value: function () use ($pageDataRaw): array {
            $itemsRaw = $pageDataRaw['itemsRaw']();

            return FileResource::collection(resource: $itemsRaw)->resolve();
        }, on: SpaceItemUpdateService::EVENT, channel: $channel);

        dd([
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

    public function emptyTrash(Request $request, string $uid): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->fileService->emptyTrash(userId: $user->id, spaceUid: $uid);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'trash' => 'Unable to empty Trash. Please try again.',
            ]);
        }

        return back();
    }
}

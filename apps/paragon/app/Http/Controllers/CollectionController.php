<?php

namespace App\Http\Controllers;

use App\Http\Requests\Collections\DeleteCollectionRequest;
use App\Http\Requests\Collections\ReorderCollectionRequest;
use App\Http\Requests\Collections\StoreCollectionRequest;
use App\Http\Requests\Collections\UpdateCollectionRequest;
use App\Services\CollectionService;
use App\Services\FileService;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use InvalidArgumentException;
use Throwable;

class CollectionController extends Controller
{
    public function __construct(private readonly CollectionService $collectionService) {}

    public function store(StoreCollectionRequest $request, string $spaceUid): RedirectResponse
    {
        $user = $request->user();
        $uid = (string) Str::uuid();
        $this->collectionService->store(userId: $user->id, spaceUid: $spaceUid, name: $request->validated(key: 'name'), uid: $uid);
        $redirectUid = 'co-'.$uid;

        return to_route('spaces.show', [
            'spaceUid' => $redirectUid,
        ]);
    }

    public function update(UpdateCollectionRequest $request, string $spaceUid, string $uid): RedirectResponse
    {
        $user = $request->user();
        $this->collectionService->update(userId: $user->id, spaceUid: $spaceUid, uid: $uid, name: $request->validated(key: 'name'));

        return back();
    }

    public function reorder(ReorderCollectionRequest $request, string $spaceUid): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->collectionService->reorder(userId: $user->id, spaceUid: $spaceUid, uids: $request->validated(key: 'uids'));
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(provider: [
                'uids' => $exception->getMessage(),
            ]);
        }

        return back();
    }

    public function delete(DeleteCollectionRequest $request, FileService $fileService, string $spaceUid, string $collectionUid): RedirectResponse
    {
        $user = $request->user();

        try {
            $fileService->deleteCollection(userId: $user->id, spaceUid: $spaceUid, collectionUid: $collectionUid);
        } catch (ModelNotFoundException) {
            abort(404);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'collection' => 'Unable to delete the collection. Please try again.',
            ]);
        }

        $redirectUid = 'sp-'.$spaceUid;

        if ($request->header(key: 'X-Space-Return-Root') === '1') {
            return to_route('spaces.show', ['spaceUid' => $redirectUid]);
        }

        return back(fallback: route('spaces.show', ['spaceUid' => $redirectUid]));
    }
}

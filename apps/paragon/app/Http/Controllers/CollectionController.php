<?php

namespace App\Http\Controllers;

use App\Http\Requests\Collections\DeleteCollectionRequest;
use App\Http\Requests\Collections\ReorderCollectionRequest;
use App\Http\Requests\Collections\StoreCollectionRequest;
use App\Http\Requests\Collections\UpdateCollectionRequest;
use App\Services\CollectionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;
use InvalidArgumentException;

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

    public function delete(DeleteCollectionRequest $request, string $spaceUid, string $uid): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->collectionService->delete(userId: $user->id, spaceUid: $spaceUid, uid: $uid);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(provider: [
                'collection' => $exception->getMessage(),
            ]);
        }

        $collectionPath = route('spaces.show', ['spaceUid' => 'co-'.$uid], absolute: false);
        $redirectUid = 'sp-'.$spaceUid;

        if (url()->previousPath() === $collectionPath) {
            return to_route('spaces.show', ['spaceUid' => $redirectUid]);
        }

        return back(fallback: route('spaces.show', ['spaceUid' => $redirectUid]));
    }
}

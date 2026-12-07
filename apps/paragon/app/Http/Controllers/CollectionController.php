<?php

namespace App\Http\Controllers;

use App\Http\Requests\Collection\DeleteCollectionRequest;
use App\Http\Requests\Collection\ReorderCollectionRequest;
use App\Http\Requests\Collection\StoreCollectionRequest;
use App\Http\Requests\Collection\UpdateCollectionRequest;
use App\Services\CollectionService;
use Illuminate\Http\RedirectResponse;
use InvalidArgumentException;

class CollectionController extends Controller
{
    public function __construct(private readonly CollectionService $collectionService) {}

    public function store(StoreCollectionRequest $request, string $spaceUid): RedirectResponse
    {
        $collection = $this->collectionService->store($request->user()->id, $spaceUid, $request->validated('name'));

        return to_route('spaces.show', [
            'uid' => 'co-'.$collection->uid,
        ]);
    }

    public function update(UpdateCollectionRequest $request, string $spaceUid, string $uid): RedirectResponse
    {
        $this->collectionService->update($request->user()->id, $spaceUid, $uid, $request->validated('name'));

        return back();
    }

    public function reorder(ReorderCollectionRequest $request, string $spaceUid): RedirectResponse
    {
        try {
            $this->collectionService->reorder($request->user()->id, $spaceUid, $request->validated('uids'));
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors([
                'uids' => $exception->getMessage(),
            ]);
        }

        return back();
    }

    public function delete(DeleteCollectionRequest $request, string $spaceUid, string $uid): RedirectResponse
    {
        try {
            $this->collectionService->delete($request->user()->id, $spaceUid, $uid);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors([
                'collection' => $exception->getMessage(),
            ]);
        }

        return to_route('spaces.show', [
            'uid' => 'sp-'.$spaceUid,
        ]);
    }
}

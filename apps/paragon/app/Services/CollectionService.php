<?php

namespace App\Services;

use App\Models\Collection;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

class CollectionService
{
    public function __construct(private readonly SpaceService $spaceService) {}

    /** @return EloquentCollection<int, Collection> */
    public function getCollections(int $userId, int $spaceId): EloquentCollection
    {
        return Collection::query()
            ->where('space_id', $spaceId)
            ->whereHas('space', fn ($query) => $query->where('user_id', $userId))
            ->withCount([
                'files' => fn ($query) => $query->withTrashed(),
            ])
            ->orderBy('position')
            ->orderBy('id')
            ->get();
    }

    public function getCollection(int $userId, string $uid, ?int $spaceId = null): Collection
    {
        $uidWithoutPrefix = str_starts_with($uid, 'co-') ? substr($uid, 3) : $uid;

        $query = Collection::query()
            ->with('space')
            ->withCount([
                'files' => fn ($query) => $query->withTrashed(),
            ])
            ->where('uid', $uidWithoutPrefix)
            ->whereHas('space', fn ($query) => $query->where('user_id', $userId));

        if ($spaceId !== null) {
            $query->where('space_id', $spaceId);
        }

        return $query->firstOrFail();
    }

    public function store(int $userId, string $spaceUid, string $name): Collection
    {
        return DB::transaction(function () use ($userId, $spaceUid, $name): Collection {
            User::query()
                ->whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();
            $space = $this->spaceService->getSpace($userId, $spaceUid);
            $position = (int) Collection::query()
                ->where('space_id', $space->id)
                ->max('position') + 1;

            return Collection::query()
                ->create([
                    'uid' => (string) Str::uuid(),
                    'space_id' => $space->id,
                    'name' => $name,
                    'position' => $position,
                ]);
        }, attempts: 3);
    }

    public function update(int $userId, string $spaceUid, string $uid, string $name): void
    {
        DB::transaction(function () use ($userId, $spaceUid, $uid, $name): void {
            User::query()
                ->whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();
            $space = $this->spaceService->getSpace($userId, $spaceUid);
            $this->getCollection(userId: $userId, uid: $uid, spaceId: $space->id)->update([
                'name' => $name,
            ]);
        }, attempts: 3);
    }

    /** @param list<string> $uids */
    public function reorder(int $userId, string $spaceUid, array $uids): void
    {
        DB::transaction(function () use ($userId, $spaceUid, $uids): void {
            User::query()
                ->whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();
            $space = $this->spaceService->getSpace($userId, $spaceUid);
            $collections = $this->getCollections($userId, $space->id)->keyBy('uid');

            if ($collections->count() !== count($uids) || array_diff($uids, $collections->keys()->all()) !== []) {
                throw new InvalidArgumentException('The collection list changed. Refresh and try again.');
            }

            foreach ($uids as $position => $uid) {
                $collections->get($uid)->update([
                    'position' => $position + 1,
                ]);
            }
        }, attempts: 3);
    }

    public function delete(int $userId, string $spaceUid, string $uid): void
    {
        DB::transaction(function () use ($userId, $spaceUid, $uid): void {
            User::query()
                ->whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();
            $space = $this->spaceService->getSpace($userId, $spaceUid);
            $collection = $this->getCollection(userId: $userId, uid: $uid, spaceId: $space->id);

            if ($collection->files()->withTrashed()->exists()) {
                throw new InvalidArgumentException('Only empty collections can be deleted. Move or permanently delete their contents, including items in Trash, first.');
            }

            $collection->delete();
        }, attempts: 3);
    }
}

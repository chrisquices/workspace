<?php

namespace App\Services;

use App\Models\Space;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;
use RuntimeException;

class SpaceService
{

    /** @return Collection<int, Space> */
    public function getSpaces(int $userId): Collection
    {
        return Space::query()
            ->where('user_id', $userId)
            ->orderBy('name')
            ->orderBy('id')
            ->get();
    }

    public function getFirstSpaceUid(int $userId): ?string
    {
        return Space::query()
            ->where('user_id', $userId)
            ->orderBy('name')
            ->orderBy('id')
            ->value('uid');
    }

    public function getSpace(int $userId, string $uid): Space
    {
        $uidWithoutPrefix = str_starts_with($uid, 'sp-') ? substr($uid, 3) : $uid;

        return Space::query()
            ->where('user_id', $userId)
            ->where('uid', $uidWithoutPrefix)
            ->firstOrFail();
    }

    /** @return array{sourceSpace: Space, destinationSpace: Space} */
    public function getTransferSpaces(int $userId, string $sourceUid, string $destinationUid): array
    {
        $sourceUid = str_starts_with($sourceUid, 'sp-') ? substr($sourceUid, 3) : $sourceUid;
        $destinationUid = str_starts_with($destinationUid, 'sp-') ? substr($destinationUid, 3) : $destinationUid;
        $spaces = Space::query()
            ->where('user_id', $userId)
            ->whereIn('uid', [$sourceUid, $destinationUid])
            ->get()
            ->keyBy('uid');
        $sourceSpace = $spaces->get($sourceUid);
        $destinationSpace = $spaces->get($destinationUid);

        if ($sourceSpace === null || $destinationSpace === null) {
            throw (new ModelNotFoundException)->setModel(Space::class);
        }

        return [
            'sourceSpace' => $sourceSpace,
            'destinationSpace' => $destinationSpace,
        ];
    }

    /** @param list<string> $allowedExtensions */
    public function store(int $userId, string $name, array $allowedExtensions, string $uid): void
    {
        Space::query()
            ->create([
                'uid' => $uid,
                'user_id' => $userId,
                'name' => $name,
                'allowed_extensions' => $allowedExtensions,
            ]);
    }

    /** @param list<string> $allowedExtensions */
    public function update(int $userId, string $uid, string $name, array $allowedExtensions): void
    {
        DB::transaction(function () use ($userId, $uid, $name, $allowedExtensions): void {
            User::query()
                ->whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();
            $spaceRaw = $this->getSpace($userId, $uid);
            $spaceRaw->update([
                'name' => $name,
                'allowed_extensions' => $allowedExtensions,
            ]);
        }, attempts: 3);
    }

    public function delete(int $userId, string $uid): void
    {
        DB::transaction(function () use ($userId, $uid): void {
            User::query()
                ->whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();
            $spaceRaw = $this->getSpace($userId, $uid);

            if ($spaceRaw->collections()->exists()) {
                throw new InvalidArgumentException('Delete all collections in this space before deleting it.');
            }

            if ($spaceRaw->files()->onlyTrashed()->exists()) {
                throw new InvalidArgumentException('Permanently delete the items in this space’s Trash before deleting it.');
            }

            $spaceRaw->delete();
        }, attempts: 3);
    }

    /** @param array<array-key, mixed> $allowedExtensions */
    public function ensureExtensionAllowed(array $allowedExtensions, string $filename): void
    {
        if (! array_is_list($allowedExtensions)) {
            throw new RuntimeException('The allowed file extensions are invalid.');
        }

        foreach ($allowedExtensions as $allowedExtension) {
            if (! is_string($allowedExtension)) {
                throw new RuntimeException('The allowed file extensions are invalid.');
            }
        }

        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));

        if ($allowedExtensions !== [] && ! in_array($extension, $allowedExtensions, true)) {
            throw new InvalidArgumentException('The file "'.$filename.'" has an extension that is not allowed in this space.');
        }
    }

    public function seedDefaults(): void
    {
        foreach (User::query()
            ->orderBy('id')
            ->get() as $user) {
            if (! Space::query()
                ->where('user_id', $user->id)
                ->exists()) {
                $this->store($user->id, 'Space', [], (string) Str::uuid());
            }
        }
    }
}

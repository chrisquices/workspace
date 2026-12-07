<?php

namespace App\Services;

use App\Models\Space;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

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

    public function getSpace(int $userId, string $uid): Space
    {
        $uidWithoutPrefix = str_starts_with($uid, 'sp-') ? substr($uid, 3) : $uid;

        return Space::query()
            ->where('user_id', $userId)
            ->where('uid', $uidWithoutPrefix)
            ->firstOrFail();
    }

    /** @param list<string> $allowedExtensions */
    public function store(int $userId, string $name, array $allowedExtensions): Space
    {
        return Space::query()
            ->create([
                'uid' => (string) Str::uuid(),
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
            $space = $this->getSpace($userId, $uid);
            $space->update([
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
            $space = $this->getSpace($userId, $uid);

            if ($space->collections()->exists()) {
                throw new InvalidArgumentException('Delete all collections in this space before deleting it.');
            }

            $space->delete();
        }, attempts: 3);
    }

    /** @param list<string> $allowedExtensions */
    public function ensureExtensionAllowed(array $allowedExtensions, string $filename): void
    {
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
                $this->store($user->id, 'Space', []);
            }
        }
    }
}

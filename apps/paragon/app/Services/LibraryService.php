<?php

namespace App\Services;

use App\Models\Library;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

class LibraryService
{
    /** @return Collection<int, Library> */
    public function getLibraries(int $userId): Collection
    {
        return Library::query()->where('user_id', $userId)->orderBy('name')->orderBy('id')->get();
    }

    public function getLibrary(int $userId, string $uid): Library
    {
        return Library::query()->where('user_id', $userId)->where('uid', $uid)->firstOrFail();
    }

    /** @param list<string> $allowedExtensions */
    public function store(int $userId, string $name, array $allowedExtensions): Library
    {
        return Library::query()->create([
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
            User::query()->whereKey($userId)->lockForUpdate()->firstOrFail();
            $library = $this->getLibrary($userId, $uid);
            $library->update([
                'name' => $name,
                'allowed_extensions' => $allowedExtensions,
            ]);
        }, attempts: 3);
    }

    /** @param list<string> $allowedExtensions */
    public function ensureExtensionAllowed(array $allowedExtensions, string $filename): void
    {
        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));

        if ($allowedExtensions !== [] && ! in_array($extension, $allowedExtensions, true)) {
            throw new InvalidArgumentException('The file "'.$filename.'" has an extension that is not allowed in this library.');
        }
    }

    public function seedDefaults(): void
    {
        foreach (User::query()->orderBy('id')->get() as $user) {
            if (! Library::query()->where('user_id', $user->id)->exists()) {
                $this->store($user->id, 'Library', []);
            }
        }
    }
}

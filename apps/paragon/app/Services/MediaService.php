<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class MediaService
{
    public function store(int $userId, UploadedFile $file): string
    {
        $uid = (string) Str::uuid();
        $url = route('media.show', ['uid' => $uid], false);
        $path = Storage::disk('local')->putFileAs("users/{$userId}/media", $file, $uid, 'private');

        if ($path === false) {
            throw new RuntimeException('Unable to store media.');
        }

        return $url;
    }

    public function path(int $userId, string $uid): ?string
    {
        $disk = Storage::disk('local');
        $path = "users/{$userId}/media/{$uid}";

        return Str::isUuid($uid) && $disk->exists($path) ? $disk->path($path) : null;
    }

    /** @param array<array-key, string|null> $urls */
    public function delete(int $userId, array $urls): void
    {
        foreach ($urls as $url) {
            if ($url === null) {
                continue;
            }

            $uid = basename($url);
            if (Str::isUuid($uid) && $url === route('media.show', ['uid' => $uid], false)) {
                Storage::disk('local')->delete("users/{$userId}/media/{$uid}");
            }
        }
    }
}

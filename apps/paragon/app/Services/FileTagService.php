<?php

namespace App\Services;

use App\Helpers\TagHelper;
use App\Jobs\GenerateFileTags;
use App\Models\File;
use App\Models\Tag;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use RuntimeException;
use stdClass;
use Throwable;

class FileTagService
{
    private const HASH_ARCHIVE_PATH = 'seeders/data/file-hashes.json';

    public function __construct(private readonly FileService $fileService) {}

    /** @return Collection<int, Tag> */
    public function searchAvailable(int $userId, string $uid, ?string $search): Collection
    {
        $fileRaw = $this->fileService->getFile(userId: $userId, uid: $uid);

        if ($fileRaw->mime_type === 'inode/directory') {
            return new Collection;
        }

        $attached = DB::table('file_tags')->select(['tag_id'])->where('file_id', $fileRaw->id);
        $query = Tag::query()
            ->join('tag_groups', 'tag_groups.id', '=', 'tags.tag_group_id')
            ->whereNotIn('tags.id', $attached);
        $term = mb_strtolower(trim($search ?? ''));

        if ($term !== '') {
            $namePattern = strtr($term, [
                '!' => '!!',
                '%' => '!%',
                '_' => '!_',
            ]);

            $query->whereRaw("LOWER(tags.name) LIKE ? ESCAPE '!'", ['%'.$namePattern.'%'])
                ->orderByRaw("CASE WHEN LOWER(tags.name) = ? THEN 0 WHEN LOWER(tags.name) LIKE ? ESCAPE '!' THEN 1 ELSE 2 END", [$term, $namePattern.'%']);
        }

        return $query
            ->orderBy('tag_groups.sort_order')
            ->orderByRaw('tags.sort_order IS NULL')
            ->orderBy('tags.sort_order')
            ->orderBy('tags.name')
            ->orderBy('tags.id')
            ->limit(30)
            ->get(['tags.id', 'tags.name', 'tag_groups.category']);
    }

    /** @param list<int|string> $tagIds */
    public function add(int $userId, string $uid, array $tagIds): void
    {
        DB::transaction(function () use ($userId, $uid, $tagIds): void {
            $file = File::query()
                ->where('user_id', $userId)
                ->where('uid', $uid)
                ->lockForUpdate()
                ->firstOrFail();

            if ($file->mime_type === 'inode/directory') {
                throw new InvalidArgumentException('Choose a file to add tags.');
            }

            if (in_array($file->tag_status, ['queued', 'generating'], true)) {
                throw new InvalidArgumentException('Wait for tag generation to finish before adding tags.');
            }

            $available = Tag::query()
                ->whereIntegerInRaw('id', $tagIds)
                ->pluck('id')
                ->all();

            if (count($available) !== count($tagIds)) {
                throw new InvalidArgumentException('One or more selected tags are no longer available.');
            }

            $changes = $file->tags()->syncWithoutDetaching($available);

            if ($changes['attached'] !== []) {
                SpaceItemUpdateService::publish($file->user_id, $file->space_id);
            }
        }, attempts: 3);
    }

    public function enqueue(int $userId, string $uid): bool
    {
        $fileRaw = $this->fileService->getFile(userId: $userId, uid: $uid);

        if (! str_starts_with($fileRaw->mime_type, 'image/') && ! str_starts_with($fileRaw->mime_type, 'video/') && ! in_array($fileRaw->extension, ['mp4', 'mov'], true)) {
            return false;
        }

        $claimed = File::query()
            ->whereKey($fileRaw->id)
            ->where(function (Builder $query): void {
                $query->whereNull('tag_status')->orWhereIn('tag_status', ['completed', 'failed']);
            })
            ->update([
                'tag_status' => 'queued',
            ]);

        if ($claimed) {
            try {
                Bus::dispatch(new GenerateFileTags($fileRaw->id, $this));
            } catch (Throwable $exception) {
                $this->markFailed($fileRaw->id);

                throw $exception;
            }

            SpaceItemUpdateService::publish($fileRaw->user_id, $fileRaw->space_id);
        }

        return true;
    }

    public function saveHash(int $userId, string $uid): void
    {
        $fileRaw = $this->fileService->getFile(userId: $userId, uid: $uid);

        if ($fileRaw->mime_type === 'inode/directory') {
            throw new InvalidArgumentException('Choose a file to save its hash.');
        }

        $hash = $this->hashOriginal($fileRaw->disk, $fileRaw->path);
        $tagCodes = $fileRaw->tags()->select(['tags.code'])->get()->map(function (Tag $tag): string {
            return $tag->code;
        })->all();

        $this->appendHashTags($hash, array_values($tagCodes));
    }

    /** @return array{restored: int, errors: list<string>} */
    public function restoreTags(): array
    {
        $hashes = $this->readHashArchive();
        $restored = 0;
        $errors = [];

        if ($hashes === []) {
            return [
                'restored' => $restored,
                'errors' => $errors,
            ];
        }

        $files = File::query()
            ->withTrashed()
            ->where('mime_type', '!=', 'inode/directory')
            ->lazyById(100);

        foreach ($files as $file) {
            try {
                $hash = $this->hashOriginal($file->disk, $file->path);

                if (! isset($hashes[$hash])) {
                    continue;
                }

                $codes = $hashes[$hash];

                DB::transaction(function () use ($file, $codes): void {
                    $fileRaw = File::query()
                        ->withTrashed()
                        ->whereKey($file->id)
                        ->lockForUpdate()
                        ->firstOrFail();

                    if (in_array($fileRaw->tag_status, ['queued', 'generating'], true)) {
                        throw new RuntimeException('Tag generation is pending for this file.');
                    }

                    $tagIdsByCode = Tag::query()
                        ->join('tag_groups', 'tag_groups.id', '=', 'tags.tag_group_id')
                        ->whereIn('tags.code', $codes)
                        ->orderBy('tag_groups.sort_order')
                        ->orderBy('tags.id')
                        ->get(['tags.id', 'tags.code'])
                        ->uniqueStrict('code')
                        ->pluck('id', 'code')
                        ->all();
                    $missingCodes = array_diff($codes, array_keys($tagIdsByCode));

                    if ($missingCodes !== []) {
                        throw new RuntimeException('Unknown tag codes: '.implode(', ', $missingCodes));
                    }

                    $fileRaw->tags()->sync(array_values($tagIdsByCode));
                }, attempts: 3);

                $restored++;
            } catch (Throwable $exception) {
                $errors[] = "{$file->uid}: {$exception->getMessage()}";
            }
        }

        return [
            'restored' => $restored,
            'errors' => $errors,
        ];
    }

    private function hashOriginal(string $disk, string $path): string
    {
        $source = Storage::disk($disk)->readStream($path);

        if (! is_resource($source)) {
            throw new RuntimeException('Could not open the original file for hashing.');
        }

        try {
            $context = hash_init('sha256');
            hash_update_stream($context, $source);

            if (! feof($source)) {
                throw new RuntimeException('Could not read the entire original file.');
            }

            return hash_final($context);
        } finally {
            fclose($source);
        }
    }

    /** @return array<string, list<string>> */
    private function readHashArchive(): array
    {
        $contents = file_get_contents(database_path(self::HASH_ARCHIVE_PATH));

        if ($contents === false) {
            throw new RuntimeException('Could not read the file hash archive.');
        }

        $hashes = json_decode($contents, flags: JSON_THROW_ON_ERROR);

        if (! $hashes instanceof stdClass) {
            throw new RuntimeException('The file hash archive must contain a JSON object.');
        }

        $archive = [];

        foreach (get_object_vars($hashes) as $hash => $codes) {
            if (! is_string($hash) || preg_match('/\A[a-f0-9]{64}\z/', $hash) !== 1 || ! is_array($codes) || ! array_is_list($codes)) {
                throw new RuntimeException('The file hash archive must map SHA-256 hashes to tag code lists.');
            }

            $tagCodes = array_filter($codes, is_string(...));

            if ($tagCodes !== $codes) {
                throw new RuntimeException("Invalid tag codes for saved hash {$hash}.");
            }

            $archive[$hash] = $tagCodes;
        }

        return $archive;
    }

    /** @param list<string> $tagCodes */
    private function appendHashTags(string $hash, array $tagCodes): void
    {
        $path = database_path(self::HASH_ARCHIVE_PATH);
        $lock = fopen(storage_path('framework/file-hashes.lock'), 'c');

        if ($lock === false) {
            throw new RuntimeException('Could not open the file hash archive lock.');
        }

        try {
            if (! flock($lock, LOCK_EX)) {
                throw new RuntimeException('Could not lock the file hash archive.');
            }

            $hashes = $this->readHashArchive();
            $savedCodes = $hashes[$hash] ?? [];

            $newCodes = array_diff(array_unique($tagCodes), $savedCodes);

            if (isset($hashes[$hash]) && $newCodes === []) {
                return;
            }

            $hashes[$hash] = [...$savedCodes, ...array_values($newCodes)];
            $json = json_encode((object) $hashes, JSON_THROW_ON_ERROR | JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)."\n";
            $temporary = tempnam(dirname($path), '.file-hashes-');

            if ($temporary === false) {
                throw new RuntimeException('Could not create a temporary file for the hash archive.');
            }

            try {
                if (file_put_contents($temporary, $json) !== strlen($json) || ! rename($temporary, $path)) {
                    throw new RuntimeException('Could not save the file hash archive.');
                }
            } finally {
                if (is_file($temporary)) {
                    unlink($temporary);
                }
            }
        } finally {
            fclose($lock);
        }
    }

    /** @param list<array{name: string, category: string}> $tags */
    public function remove(int $userId, string $uid, array $tags): void
    {
        $tagsByCategory = [];

        foreach ($tags as $tag) {
            $tagsByCategory[$tag['category']][$tag['name']] = true;
        }

        DB::transaction(function () use ($userId, $uid, $tagsByCategory): void {
            $file = File::query()
                ->where('user_id', $userId)
                ->where('uid', $uid)
                ->lockForUpdate()
                ->firstOrFail();

            if (in_array($file->tag_status, ['queued', 'generating'], true)) {
                throw new InvalidArgumentException('Wait for tag generation to finish before removing tags.');
            }

            $attachedTags = $file->tags()->get();
            $tagIds = [];

            foreach ($attachedTags as $tag) {
                if (isset($tagsByCategory[$tag->category][$tag->name])) {
                    $tagIds[] = $tag->id;
                }
            }

            if ($tagIds !== []) {
                $file->tags()->detach($tagIds);
                SpaceItemUpdateService::publish($file->user_id, $file->space_id);
            }
        }, attempts: 3);
    }

    public function generate(int $fileId, bool $retry = false): void
    {
        $claimed = File::query()
            ->withTrashed()
            ->whereKey($fileId)
            ->whereIn('tag_status', $retry ? ['queued', 'generating'] : ['queued'])
            ->update([
                'tag_status' => 'generating',
            ]);

        if (! $claimed) {
            return;
        }

        try {
            $file = File::query()
                ->withTrashed()
                ->find($fileId);

            if ($file === null) {
                return;
            }

            if ($file->trashed()) {
                $this->markFailed($fileId);

                return;
            }

            SpaceItemUpdateService::publish($file->user_id, $file->space_id);

            $source = Storage::disk($file->disk)->path($file->path);
            $suggestions = str_starts_with($file->mime_type, 'image/')
                ? TaggerService::suggestForImage($source)
                : TaggerService::suggestForVideo($source, $file->duration);

            $this->storeSuggestions($fileId, $suggestions);
        } catch (Throwable $exception) {
            $this->updateJobStatus($fileId, 'queued', ['generating']);

            throw $exception;
        }
    }

    public function markFailed(int $fileId): void
    {
        $this->updateJobStatus($fileId, 'failed', ['queued', 'generating']);
    }

    /** @param list<string> $from */
    private function updateJobStatus(int $fileId, string $status, array $from): void
    {
        $file = File::query()
            ->withTrashed()
            ->find($fileId);

        if ($file === null) {
            return;
        }

        $updated = File::query()
            ->withTrashed()
            ->whereKey($fileId)
            ->whereIn('tag_status', $from)
            ->update([
                'tag_status' => $status,
            ]);

        if ($updated) {
            SpaceItemUpdateService::publish($file->user_id, $file->space_id);
        }
    }

    /** @param list<mixed> $suggestions */
    private function storeSuggestions(int $fileId, array $suggestions): void
    {
        $normalized = [];

        foreach ($suggestions as $tag) {
            if (! is_array($tag) || ! is_string($tag['name'] ?? null) || ! in_array($tag['category'] ?? null, ['general', 'character', 'copyright'], true)) {
                throw new RuntimeException('The tagging program returned an invalid tag.');
            }

            $code = TagHelper::normalizeCode($tag['name']);

            if ($code === '') {
                continue;
            }

            $category = $tag['category'];
            $normalized[$category.':'.$code] = [
                'name' => TagHelper::formatName($code),
                'category' => $category,
                'code' => $code,
            ];
        }

        DB::transaction(function () use ($fileId, $normalized): void {
            $file = File::query()
                ->withTrashed()
                ->whereKey($fileId)
                ->where('tag_status', 'generating')
                ->lockForUpdate()
                ->first();

            if ($file === null) {
                return;
            }

            if ($file->trashed()) {
                $this->markFailed($fileId);

                return;
            }

            $tags = array_values($normalized);
            TagGroupService::storeTags($tags);
            $tagIds = TagGroupService::tagIds($tags);
            $file->tags()->sync($tagIds);
            $file->update([
                'tag_status' => 'completed',
            ]);

            SpaceItemUpdateService::publish($file->user_id, $file->space_id);
        }, attempts: 3);
    }

}

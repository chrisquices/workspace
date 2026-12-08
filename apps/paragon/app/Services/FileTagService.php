<?php

namespace App\Services;

use App\Helpers\TagHelper;
use App\Jobs\GenerateFileTags;
use App\Models\File;
use App\Models\Tag;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class FileTagService
{
    public function __construct(private readonly FileService $fileService) {}

    /** @param list<array<string, mixed>> $tags */
    public function importCatalog(array $tags): void
    {
        DB::transaction(function () use ($tags): void {
            foreach (array_chunk($tags, 1000) as $batch) {
                Tag::query()
                    ->insertOrIgnore($batch);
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

            $attachedTags = $file->tags()->get(['tags.id', 'tags.name', 'tags.category']);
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
            $normalized[$category][$code] = [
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

            $tagIds = [];

            foreach ($normalized as $category => $tags) {
                Tag::query()
                    ->insertOrIgnore(array_values($tags));

                $tagIds += Tag::query()
                    ->where('category', $category)
                    ->whereIn('code', array_column($tags, 'code'))
                    ->pluck('id', 'code')
                    ->all();
            }

            $file->tags()->sync(array_values($tagIds));
            $file->update([
                'tag_status' => 'completed',
            ]);

            SpaceItemUpdateService::publish($file->user_id, $file->space_id);
        }, attempts: 3);
    }

}

<?php

namespace App\Services;

use App\Helpers\TagHelper;
use App\Jobs\GenerateFileTags;
use App\Models\File;
use App\Models\Tag;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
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

        $videoFrame = null;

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
            $image = $source;

            if (! str_starts_with($file->mime_type, 'image/')) {
                $videoFrame = tempnam(sys_get_temp_dir(), 'paragon-tags-');

                if ($videoFrame === false) {
                    throw new RuntimeException('Could not create the tagging frame.');
                }

                Process::timeout(15)->run([config('media.ffmpeg'), '-nostdin', '-v', 'error', '-y', '-ss', (string) min(5, ($file->duration ?? 0) / 2), '-i', $source, '-map', '0:v:0', '-frames:v', '1', '-c:v', 'png', '-f', 'image2', '-update', '1', $videoFrame])->throw();
                $image = $videoFrame;
            }

            $result = Process::timeout(40)->run([config('media.tagger'), storage_path('app/private/models'), $image])->throw();
            $suggestions = json_decode($result->output(), true, flags: JSON_THROW_ON_ERROR);

            if (! is_array($suggestions) || ! array_is_list($suggestions)) {
                throw new RuntimeException('The tagging program returned an invalid result.');
            }

            $this->storeSuggestions($fileId, $suggestions);
        } catch (Throwable $exception) {
            $this->updateJobStatus($fileId, 'queued', ['generating']);

            throw $exception;
        } finally {
            if (is_string($videoFrame)) {
                unlink($videoFrame);
            }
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

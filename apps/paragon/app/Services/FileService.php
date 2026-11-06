<?php

namespace App\Services;

use App\Helpers\FileHelper;
use App\Jobs\GenerateFileThumbnail;
use App\Models\File;
use App\Models\User;
use Illuminate\Contracts\Filesystem\FileNotFoundException;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class FileService
{
    public function getFiles(User $user): Collection
    {
        return File::query()
            ->where('user_id', $user->getKey())
            ->latest()
            ->orderByDesc('id')
            ->get();
    }

    public function getFile(User $user, string $uid): File
    {
        return File::query()
            ->where('user_id', $user->getKey())
            ->where('uid', $uid)
            ->firstOrFail();
    }

    public function prepareDownload(File $file, string $format): array
    {
        $disk = Storage::disk($file->disk);

        if (! $disk->exists($file->path)) {
            throw new FileNotFoundException;
        }

        $path = $disk->path($file->path);

        if ($format === 'original') {
            return [
                'path' => $path,
                'name' => $file->name,
                'mimeType' => $file->mime_type,
            ];
        }

        if (! str_starts_with($file->mime_type, 'image/')) {
            throw new InvalidArgumentException('Image variations are only available for photos.');
        }

        $resolution = Str::before($format, '-');
        $encoding = Str::after($format, '-');
        $variant = collect(FileHelper::imageResolutions($file->width, $file->height))->firstWhere('value', $resolution);

        if ($variant === null || ! in_array($encoding, ['source', 'png', 'jpg'], true)) {
            throw new InvalidArgumentException('This image resolution is not available for this file.');
        }

        $extension = $encoding === 'source' ? strtolower($file->extension) : $encoding;
        $mimeType = $encoding === 'source' ? $file->mime_type : ($encoding === 'png' ? 'image/png' : 'image/jpeg');

        return [
            'path' => null,
            'contents' => FileHelper::generateImageVariation($path, max($variant['width'], $variant['height']), $extension),
            'name' => pathinfo($file->name, PATHINFO_FILENAME).'-'.Str::before($format, '-').'.'.$extension,
            'mimeType' => $mimeType,
        ];
    }

    public function storeImageDimensions(File $file): void
    {
        if (! str_starts_with($file->mime_type, 'image/') || ($file->width && $file->height)) {
            return;
        }

        $file->update(FileHelper::readImageDimensions(Storage::disk($file->disk)->path($file->path)));
    }

    public function backfillImageDimensions(): array
    {
        $updated = 0;
        $failed = 0;
        $files = File::query()
            ->where('mime_type', 'like', 'image/%')
            ->where(function ($query): void {
                $query->whereNull('width')->orWhereNull('height');
            })
            ->lazyById(100);

        foreach ($files as $file) {
            try {
                $this->storeImageDimensions($file);
                $updated++;
            } catch (Throwable $exception) {
                report($exception);
                $failed++;
            }
        }

        return [
            'updated' => $updated,
            'failed' => $failed,
        ];
    }

    public function uploadFile(UploadedFile $file, User $user, string $clientId): File
    {
        $existingFileQuery = File::query()
            ->where('user_id', $user->getKey())
            ->where('client_id', $clientId)
            ->useWritePdo();
        $existingFile = $existingFileQuery->first();

        if ($existingFile) {
            return $existingFile;
        }

        if (! $file->isValid()) {
            throw new RuntimeException('The uploaded file is not valid.');
        }

        $size = $file->getSize();

        if ($size === false) {
            throw new RuntimeException('Unable to determine the uploaded file size.');
        }

        $uid = Str::uuid()->toString();
        $mimeType = $file->getMimeType() ?? 'application/octet-stream';
        $extension = $file->extension() ?: 'bin';
        $directory = 'users/'.$user->getKey().'/files';
        $filename = $uid.'.'.$extension;
        $path = $directory.'/'.$filename;
        $disk = Storage::disk('local');

        try {
            if ($disk->putFileAs($directory, $file, $filename, 'private') === false) {
                throw new RuntimeException('Unable to store the uploaded file.');
            }

            $storedFile = DB::transaction(function () use ($uid, $user, $clientId, $file, $extension, $path, $mimeType, $size): File {
                return File::create([
                    'uid' => $uid,
                    'user_id' => $user->getKey(),
                    'client_id' => $clientId,
                    'name' => $file->getClientOriginalName(),
                    'extension' => $extension,
                    'disk' => 'local',
                    'path' => $path,
                    'mime_type' => $mimeType,
                    'size' => $size,
                    'thumbnail_pending' => true,
                ]);
            });
        } catch (Throwable $exception) {
            try {
                if (! $disk->delete($path)) {
                    throw new RuntimeException("Unable to clean up failed upload [{$path}].");
                }
            } catch (Throwable $cleanupException) {
                report($cleanupException);
            }

            if ($exception instanceof UniqueConstraintViolationException) {
                $existingFile = $existingFileQuery->first();

                if ($existingFile) {
                    return $existingFile;
                }
            }

            throw $exception;
        }

        DB::afterCommit(function () use ($storedFile): void {
            try {
                GenerateFileThumbnail::dispatch($storedFile->getKey(), $this);
            } catch (Throwable $exception) {
                report($exception);
                $this->completeThumbnail($storedFile->getKey());
            }
        });

        return $storedFile;
    }

    public function deleteFile(File $file): void
    {
        Cache::lock('files:'.$file->getKey(), 120)->block(5, function () use ($file): void {
            $file = $file->fresh();

            if (! $file) {
                return;
            }

            $disk = Storage::disk($file->disk);

            foreach ([$file->thumbnail_path, $file->thumbnail_animated_path, $file->path] as $path) {
                if ($path && ! $disk->delete($path)) {
                    throw new RuntimeException('Unable to delete the stored file.');
                }
            }

            if (! $file->delete()) {
                throw new RuntimeException('Unable to delete the file record.');
            }
        });
    }

    public function deleteMultiple(User $user, array $uids): void
    {
        $files = File::query()
            ->where('user_id', $user->getKey())
            ->whereIn('uid', $uids)
            ->get()
            ->keyBy('uid');

        if ($files->count() !== count($uids)) {
            throw (new ModelNotFoundException)->setModel(File::class);
        }

        foreach ($uids as $uid) {
            $this->deleteFile($files[$uid]);
        }
    }

    public function generateThumbnail(int $fileId): void
    {
        Cache::lock('files:'.$fileId, 120)->block(5, function () use ($fileId): void {
            $file = File::find($fileId);

            if (! $file || ! $file->thumbnail_pending) {
                return;
            }

            $disk = Storage::disk($file->disk);
            $path = $disk->path($file->path);
            $this->storeImageDimensions($file);
            $isVideo = str_starts_with($file->mime_type, 'video/') || in_array($file->extension, ['mp4', 'mov'], true);
            $isAudio = str_starts_with($file->mime_type, 'audio/') || in_array($file->extension, ['mp3', 'wav', 'ogg'], true);

            if (($isVideo || $isAudio) && $file->duration === null) {
                $file->update([
                    'duration' => FileHelper::readMediaDuration($path, $isVideo ? 'v:0' : 'a:0'),
                ]);
            }

            $thumbnail = match (true) {
                str_starts_with($file->mime_type, 'image/') => FileHelper::generateImageThumbnail($path),
                $isVideo => FileHelper::generateVideoThumbnail($path),
                $isAudio => FileHelper::generateAudioThumbnail($path),
                default => null,
            };
            if ($thumbnail !== null) {
                $thumbnailPath = 'users/'.$file->user_id.'/thumbs/'.$file->uid.'.webp';

                if (! $disk->put($thumbnailPath, $thumbnail, 'private')) {
                    throw new RuntimeException('Unable to store the thumbnail.');
                }

                $file->update([
                    'thumbnail_path' => $thumbnailPath,
                ]);
            }

            if ($isVideo) {
                $thumbnailAnimated = FileHelper::generateAnimatedVideoThumbnail($path, $file->duration);
                $thumbnailAnimatedPath = 'users/'.$file->user_id.'/thumbs/'.$file->uid.'.animated.webp';

                if (! $disk->put($thumbnailAnimatedPath, $thumbnailAnimated, 'private')) {
                    throw new RuntimeException('Unable to store the animated thumbnail.');
                }

                $file->update([
                    'thumbnail_animated_path' => $thumbnailAnimatedPath,
                ]);
            }

            $this->completeThumbnail($fileId);
        });
    }

    public function completeThumbnail(int $fileId): void
    {
        File::whereKey($fileId)->update([
            'thumbnail_pending' => false,
        ]);
    }
}

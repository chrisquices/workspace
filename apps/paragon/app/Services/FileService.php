<?php

namespace App\Services;

use App\Helpers\FileHelper;
use App\Jobs\GenerateFileThumbnail;
use App\Models\File;
use Illuminate\Contracts\Filesystem\FileNotFoundException;
use Illuminate\Database\Eloquent\Builder;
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
use ZipArchive;

class FileService
{
    public function __construct(private readonly SpaceService $spaceService, private readonly CollectionService $collectionService) {}

    /**
     * @param  list<string>  $types
     * @return Collection<int, File>
     */
    public function getFiles(int $userId, int $spaceId, ?int $collectionId, ?string $parentUid = null, ?string $search = null, array $types = [], string $sortBy = 'created_at', string $sortDirection = 'desc'): Collection
    {
        if (! in_array($sortDirection, ['asc', 'desc'], true)) {
            throw new InvalidArgumentException('The sort direction must be asc or desc.');
        }

        if ($collectionId === null) {
            return new Collection;
        }

        $parentId = null;

        if ($parentUid !== null) {
            $folderRaw = $this->getFolder(userId: $userId, spaceId: $spaceId, collectionId: $collectionId, uid: $parentUid);
            $parentId = $folderRaw->id;
        }

        $files = File::query()
            ->with(['collection:id,uid,space_id,name,position,created_at,updated_at', 'tags:id,name,category,code'])
            ->where('user_id', $userId)
            ->where('space_id', $spaceId)
            ->where('collection_id', $collectionId)
            ->where('parent_id', $parentId);

        if ($parentId === null) {
            $files->where('mime_type', 'inode/directory');
        }

        if ($search !== null && $search !== '') {
            $files->whereLike('name', '%'.$search.'%');
        }

        if ($types !== []) {
            $extensions = [];

            foreach ($types as $type) {
                if ($type !== 'folder') {
                    $extensions[] = substr($type, 10);
                }
            }

            $files->where(function (Builder $query) use ($types, $extensions): void {
                $query->where(function (Builder $query) use ($extensions): void {
                    $query->where('mime_type', '!=', 'inode/directory')
                        ->whereIn(DB::raw('LOWER(extension)'), $extensions);
                });

                if (in_array('folder', $types, true)) {
                    $query->orWhere('mime_type', 'inode/directory');
                }
            });
        }

        $sortColumn = match ($sortBy) {
            'name' => DB::raw('LOWER(name)'),
            'type' => DB::raw("CASE
                WHEN mime_type = 'inode/directory' THEN 'folder'
                WHEN mime_type LIKE 'image/%' THEN 'image'
                WHEN mime_type LIKE 'video/%' OR extension IN ('mp4', 'mov') THEN 'video'
                WHEN mime_type LIKE 'audio/%' OR extension IN ('mp3', 'wav', 'ogg') THEN 'audio'
                ELSE 'file'
            END"),
            'size' => 'size',
            'created_at' => 'created_at',
            default => throw new InvalidArgumentException('The requested sort field is not supported.'),
        };

        $items = $files
            ->orderByRaw('CASE WHEN mime_type = ? THEN 0 ELSE 1 END', ['inode/directory'])
            ->orderBy($sortColumn, $sortDirection)
            ->orderByRaw('CASE WHEN mime_type = ? THEN LOWER(name) END ASC', ['inode/directory'])
            ->latest()
            ->orderByDesc('id')
            ->get();

        $items->where('mime_type', 'inode/directory')->load([
            'previewFiles' => function ($previews) use ($userId, $spaceId, $collectionId) {
                return $previews->select(['id', 'parent_id', 'uid'])
                    ->where('user_id', $userId)
                    ->where('space_id', $spaceId)
                    ->where('collection_id', $collectionId);
            },
        ]);

        return $items;
    }

    /** @return Collection<int, File> */
    public function getFolders(int $userId, int $spaceId): Collection
    {
        $folders = File::query()
            ->with('collection:id,uid,space_id,name,position,created_at,updated_at')
            ->where('user_id', $userId)
            ->where('space_id', $spaceId)
            ->where('mime_type', 'inode/directory')
            ->orderBy('name')
            ->orderBy('id')
            ->get();

        $foldersById = $folders->keyBy('id');

        foreach ($folders as $folder) {
            $folder->setRelation('children', new Collection);
        }

        foreach ($folders as $folder) {
            $parent = $foldersById->get($folder->parent_id);

            if ($parent !== null) {
                $parent->children->push($folder);
            }
        }

        return $folders->whereNull('parent_id')->values();
    }

    public function getFolder(int $userId, string $uid, ?int $spaceId = null, ?int $collectionId = null): File
    {
        $uidWithoutPrefix = str_starts_with($uid, 'fo-') ? substr($uid, 3) : $uid;

        $query = File::query()
            ->with([
                'collection' => function ($query) {
                    return $query->with('space:id,uid,user_id,name,allowed_extensions,created_at,updated_at')->withCount([
                        'files' => function ($files) {
                            return $files->withTrashed();
                        },
                    ]);
                },
            ])
            ->where('user_id', $userId)
            ->where('mime_type', 'inode/directory')
            ->where('uid', $uidWithoutPrefix)
            ->whereHas('collection.space', function ($query) use ($userId) {
                return $query->where('user_id', $userId);
            });

        if ($spaceId !== null) {
            $query->where('space_id', $spaceId);
        }

        if ($collectionId !== null) {
            $query->where('collection_id', $collectionId);
        }

        return $query->firstOrFail();
    }

    /** @return Collection<int, File> */
    public function getFolderPath(int $userId, int $spaceId, ?int $collectionId, ?string $uid): Collection
    {
        if ($uid === null) {
            return new Collection;
        }

        if ($collectionId === null) {
            throw (new ModelNotFoundException)->setModel(File::class);
        }

        $folderRaw = $this->getFolder(userId: $userId, spaceId: $spaceId, collectionId: $collectionId, uid: $uid);

        $folders = File::query()
            ->with('collection:id,uid,space_id,name,position,created_at,updated_at')
            ->where('user_id', $userId)
            ->where('space_id', $spaceId)
            ->where('collection_id', $collectionId)
            ->where('mime_type', 'inode/directory')
            ->get()
            ->keyBy('id');
        $folderRaw->load('collection');
        $path = new Collection;
        $visited = [];

        while ($folderRaw !== null && ! isset($visited[$folderRaw->id])) {
            $visited[$folderRaw->id] = true;
            $path->prepend($folderRaw);
            $folderRaw = $folders->get($folderRaw->parent_id);
        }

        return $path;
    }

    public function getFile(int $userId, string $uid): File
    {
        return File::query()
            ->where('user_id', $userId)
            ->where('uid', $uid)
            ->firstOrFail();
    }

    private function lockFolderSizes(int $userId): void
    {
        if (DB::table('users')->where('id', $userId)->lockForUpdate()->first() === null) {
            throw (new ModelNotFoundException)->setModel(File::class);
        }
    }

    private function adjustFolderSizes(int $userId, ?int $parentId, int $change): void
    {
        if ($change === 0) {
            return;
        }

        $visited = [];

        while ($parentId !== null) {
            if (isset($visited[$parentId])) {
                throw new RuntimeException('Unable to update sizes in a circular folder hierarchy.');
            }

            $visited[$parentId] = true;
            $folder = File::query()
                ->where('user_id', $userId)
                ->where('mime_type', 'inode/directory')
                ->whereKey($parentId)
                ->lockForUpdate()
                ->firstOrFail();

            $size = $folder->size + $change;

            if ($size < 0) {
                throw new RuntimeException('The stored folder size is inconsistent.');
            }

            $folder->size = $size;
            $folder->save();
            $parentId = $folder->parent_id;
        }
    }

    /**
     * @param  list<string>  $uids
     * @return list<string>
     */
    public function move(int $userId, string $sourceSpaceUid, string $destinationSpaceUid, string $destinationCollectionUid, array $uids, ?string $destinationFolderUid): array
    {
        return DB::transaction(function () use ($userId, $sourceSpaceUid, $destinationSpaceUid, $destinationCollectionUid, $uids, $destinationFolderUid): array {
            $movedUids = [];
            $this->lockFolderSizes($userId);
            $transferSpacesRaw = $this->spaceService->getTransferSpaces($userId, $sourceSpaceUid, $destinationSpaceUid);
            $sourceSpace = $transferSpacesRaw['sourceSpace'];
            $destinationSpace = $transferSpacesRaw['destinationSpace'];
            $collectionRaw = $this->collectionService->getCollection(userId: $userId, uid: $destinationCollectionUid, spaceId: $destinationSpace->id);
            $folders = File::query()
                ->where('user_id', $userId)
                ->where('mime_type', 'inode/directory')
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');
            $destinationFolder = $destinationFolderUid === null ? null : $folders->where('collection_id', $collectionRaw->id)->where('space_id', $destinationSpace->id)->firstWhere('uid', $destinationFolderUid);

            if ($destinationFolderUid !== null && $destinationFolder === null) {
                throw (new ModelNotFoundException)->setModel(File::class);
            }

            $files = File::query()
                ->where('user_id', $userId)
                ->where('space_id', $sourceSpace->id)
                ->whereIn('uid', $uids)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($files->count() !== count($uids)) {
                throw (new ModelNotFoundException)->setModel(File::class);
            }

            if ($destinationFolder === null && $files->contains(function (File $file): bool {
                return $file->mime_type !== 'inode/directory';
            })) {
                throw new InvalidArgumentException('Choose a folder as the destination for files.');
            }

            $rootIds = array_values($files->map(function (File $file): int {
                return $file->id;
            })->all());
            $transferFilesRaw = $this->getTransferFiles($userId, $sourceSpace->id, $rootIds);
            foreach ($transferFilesRaw as $transferFile) {
                if ($sourceSpace->id !== $destinationSpace->id && $transferFile->mime_type !== 'inode/directory') {
                    $this->spaceService->ensureExtensionAllowed($destinationSpace->allowed_extensions, $transferFile->name);
                }
            }

            $ancestor = $destinationFolder;
            $visited = [];

            while ($ancestor !== null) {
                if (isset($visited[$ancestor->id]) || $files->contains('id', $ancestor->id)) {
                    throw new InvalidArgumentException('A folder cannot be moved into itself or one of its descendants.');
                }

                $visited[$ancestor->id] = true;
                $ancestor = $folders->get($ancestor->parent_id);
            }

            $ordered = $files->sortByDesc(function (File $file) use ($folders): int {
                $depth = 0;
                $ancestor = $folders->get($file->parent_id);
                $visited = [];

                while ($ancestor !== null) {
                    if (isset($visited[$ancestor->id])) {
                        throw new RuntimeException('Unable to move items in a circular folder hierarchy.');
                    }

                    $visited[$ancestor->id] = true;
                    $depth++;
                    $ancestor = $folders->get($ancestor->parent_id);
                }

                return $depth;
            });

            foreach ($ordered as $file) {
                $current = File::query()
                    ->where('user_id', $userId)
                    ->whereKey($file->id)
                    ->firstOrFail();
                if ($current->parent_id === $destinationFolder?->id && $current->space_id === $destinationSpace->id && $current->collection_id === $collectionRaw->id) {
                    continue;
                }

                $this->adjustFolderSizes($userId, $current->parent_id, -$current->size);
                $this->adjustFolderSizes($userId, $destinationFolder?->id, $current->size);
                $current->parent_id = $destinationFolder?->id;
                $current->save();
                $movedUids[] = $current->uid;
            }

            File::query()
                ->withTrashed()
                ->where('user_id', $userId)
                ->whereIn('id', $transferFilesRaw->modelKeys())
                ->update([
                    'space_id' => $destinationSpace->id,
                    'collection_id' => $collectionRaw->id,
                ]);

            return $movedUids;
        }, attempts: 3);
    }

    /**
     * @param  list<string>  $uids
     * @return list<string>
     */
    public function copy(int $userId, string $sourceSpaceUid, string $destinationSpaceUid, string $destinationCollectionUid, array $uids, ?string $destinationFolderUid): array
    {
        $storedPaths = [];
        $pendingThumbnails = [];

        try {
            $copiedUids = DB::transaction(function () use ($userId, $sourceSpaceUid, $destinationSpaceUid, $destinationCollectionUid, $uids, $destinationFolderUid, &$storedPaths, &$pendingThumbnails): array {
                $copiedUids = [];
                $this->lockFolderSizes($userId);
                $transferSpacesRaw = $this->spaceService->getTransferSpaces($userId, $sourceSpaceUid, $destinationSpaceUid);
                $sourceSpace = $transferSpacesRaw['sourceSpace'];
                $destinationSpace = $transferSpacesRaw['destinationSpace'];
                $collectionRaw = $this->collectionService->getCollection(userId: $userId, uid: $destinationCollectionUid, spaceId: $destinationSpace->id);
                $folders = File::query()
                    ->where('user_id', $userId)
                    ->where('mime_type', 'inode/directory')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');
                $destination = $destinationFolderUid === null ? null : $folders->where('collection_id', $collectionRaw->id)->where('space_id', $destinationSpace->id)->firstWhere('uid', $destinationFolderUid);
                $sources = File::query()
                    ->where('user_id', $userId)
                    ->where('space_id', $sourceSpace->id)
                    ->whereIn('uid', $uids)
                    ->lockForUpdate()
                    ->get();

                if (($destinationFolderUid !== null && $destination === null) || $sources->count() !== count($uids)) {
                    throw (new ModelNotFoundException)->setModel(File::class);
                }

                if ($destination === null && $sources->contains(function (File $file): bool {
                    return $file->mime_type !== 'inode/directory';
                })) {
                    throw new InvalidArgumentException('Choose a folder as the destination for files.');
                }

                $ancestor = $destination;
                $visited = [];
                while ($ancestor !== null) {
                    if (isset($visited[$ancestor->id]) || $sources->contains('id', $ancestor->id)) {
                        throw new InvalidArgumentException('A folder cannot be copied into itself or one of its descendants.');
                    }
                    $visited[$ancestor->id] = true;
                    $ancestor = $folders->get($ancestor->parent_id);
                }

                $queue = [];
                foreach ($sources as $source) {
                    $ancestor = $folders->get($source->parent_id);
                    $visited = [];
                    while ($ancestor !== null) {
                        if (isset($visited[$ancestor->id])) {
                            throw new RuntimeException('Unable to copy items in a circular folder hierarchy.');
                        }
                        if ($sources->contains('id', $ancestor->id)) {
                            continue 2;
                        }
                        $visited[$ancestor->id] = true;
                        $ancestor = $folders->get($ancestor->parent_id);
                    }
                    $queue[] = [$source, $destination?->id];
                }

                $visited = [];
                for ($index = 0; $index < count($queue); $index++) {
                    [$source, $parentId] = $queue[$index];
                    if (isset($visited[$source->id])) {
                        throw new RuntimeException('Unable to copy items in a circular folder hierarchy.');
                    }
                    $visited[$source->id] = true;
                    $copy = $source->replicate(['uid', 'client_id', 'path', 'thumbnail_path', 'thumbnail_animated_path', 'tag_status', 'trash_root_uid', 'deleted_at']);
                    $copy->uid = (string) Str::uuid();
                    $copy->client_id = Str::random(32);
                    $copy->parent_id = $parentId;
                    $copy->space_id = $destinationSpace->id;
                    $copy->collection_id = $collectionRaw->id;
                    $copy->path = '';
                    $extension = $source->mime_type === 'inode/directory' ? '' : pathinfo($source->name, PATHINFO_EXTENSION);
                    $copy->name = $this->copyName($userId, $collectionRaw->id, $parentId, $source->name, $extension);

                    if ($source->mime_type === 'inode/directory') {
                        $copy->size = 0;
                    } else {
                        $this->spaceService->ensureExtensionAllowed($destinationSpace->allowed_extensions, $source->name);
                        $disk = Storage::disk($source->disk);
                        foreach (['path', 'thumbnail_path', 'thumbnail_animated_path'] as $attribute) {
                            $path = $source->{$attribute};
                            if (! $path) {
                                if ($attribute === 'path') {
                                    throw new FileNotFoundException;
                                }

                                continue;
                            }
                            $copiedPath = dirname($path).'/'.$copy->uid;
                            $copiedPath .= $attribute === 'thumbnail_animated_path' ? '.animated.webp' : '.'.pathinfo($path, PATHINFO_EXTENSION);
                            $storedPaths[] = [$source->disk, $copiedPath];
                            if (! $disk->copy($path, $copiedPath)) {
                                throw new RuntimeException('Unable to copy the stored file.');
                            }
                            $copy->{$attribute} = $copiedPath;
                        }
                    }

                    $copy->save();
                    $this->adjustFolderSizes($userId, $parentId, $copy->size);

                    if ($parentId === $destination?->id) {
                        $copiedUids[] = $copy->uid;
                    }

                    if ($source->mime_type === 'inode/directory') {
                        $children = File::query()
                            ->where('user_id', $userId)
                            ->where('space_id', $sourceSpace->id)
                            ->where('parent_id', $source->id)
                            ->lockForUpdate()
                            ->get();
                        foreach ($children as $child) {
                            $queue[] = [$child, $copy->id];
                        }
                    } elseif ($copy->thumbnail_pending) {
                        $pendingThumbnails[] = $copy->id;
                    }
                }

                return $copiedUids;
            });
        } catch (Throwable $exception) {
            foreach ($storedPaths as [$disk, $path]) {
                try {
                    if (! Storage::disk($disk)->delete($path)) {
                        throw new RuntimeException('Unable to clean up an incomplete file copy.');
                    }
                } catch (Throwable $cleanupException) {
                    report($cleanupException);
                }
            }
            throw $exception;
        }

        foreach ($pendingThumbnails as $fileId) {
            try {
                GenerateFileThumbnail::dispatch($fileId, $this);
            } catch (Throwable $exception) {
                report($exception);
            }
        }

        return $copiedUids;
    }

    /**
     * @param  list<int>  $rootIds
     * @return Collection<int, File>
     */
    private function getTransferFiles(int $userId, int $spaceId, array $rootIds): Collection
    {
        $files = new Collection;
        $pending = $rootIds;

        while ($pending !== []) {
            $batch = File::query()
                ->withTrashed()
                ->where('user_id', $userId)
                ->where('space_id', $spaceId)
                ->whereIn('id', $pending)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();
            $files = $files->merge($batch);
            $pending = File::query()
                ->withTrashed()
                ->where('user_id', $userId)
                ->where('space_id', $spaceId)
                ->whereIn('parent_id', $pending)
                ->whereNotIn('id', $files->modelKeys())
                ->pluck('id')
                ->all();
        }

        return $files;
    }

    private function copyName(int $userId, int $collectionId, ?int $parentId, string $name, string $extension): string
    {
        $candidate = $name;
        $suffix = $extension === '' ? '' : '.'.$extension;
        $base = $suffix !== '' && str_ends_with($name, $suffix) ? mb_substr($name, 0, -mb_strlen($suffix)) : $name;
        $number = 1;

        while (File::query()
            ->where('user_id', $userId)
            ->where('collection_id', $collectionId)
            ->where('parent_id', $parentId)
            ->where('name', $candidate)
            ->exists()) {
            $label = $number === 1 ? ' copy' : ' copy '.$number;
            $candidate = mb_substr($base, 0, 255 - mb_strlen($label.$suffix)).$label.$suffix;
            $number++;
        }

        return $candidate;
    }

    public function update(int $userId, string $uid, string $name): void
    {
        $file = File::query()
            ->withTrashed()
            ->where('user_id', $userId)
            ->where('uid', $uid)
            ->firstOrFail();
        $extension = $file->mime_type === 'inode/directory' ? '' : pathinfo($file->name, PATHINFO_EXTENSION);
        $filename = $extension === '' ? $name : $name.'.'.$extension;

        if (mb_strlen($filename) > 255) {
            throw new InvalidArgumentException('The file name must be 255 characters or fewer, including the extension.');
        }

        $file->name = $filename;
        $file->save();
    }

    public function store(int $userId, string $spaceUid, string $collectionUid, string $name, ?string $parentUid = null, ?string $uid = null): void
    {
        DB::transaction(function () use ($userId, $spaceUid, $collectionUid, $name, $parentUid, $uid): void {
            $this->lockFolderSizes($userId);
            $spaceRaw = $this->spaceService->getSpace($userId, $spaceUid);
            $collectionRaw = $this->collectionService->getCollection(userId: $userId, uid: $collectionUid, spaceId: $spaceRaw->id);
            $parent = $parentUid === null ? null : File::query()
                ->where('user_id', $userId)
                ->where('space_id', $spaceRaw->id)
                ->where('collection_id', $collectionRaw->id)
                ->where('mime_type', 'inode/directory')
                ->where('uid', $parentUid)
                ->lockForUpdate()
                ->firstOrFail();

            File::query()
                ->create([
                    'uid' => $uid ?? (string) Str::uuid(),
                    'user_id' => $userId,
                    'space_id' => $spaceRaw->id,
                    'collection_id' => $collectionRaw->id,
                    'parent_id' => $parent?->id,
                    'client_id' => Str::random(32),
                    'name' => $name,
                    'extension' => '',
                    'disk' => 'local',
                    'path' => '',
                    'mime_type' => 'inode/directory',
                    'size' => 0,
                ]);
        }, attempts: 3);
    }

    /** @return array{path: string, name: string, mimeType: string} */
    public function prepareDisplay(int $userId, string $uid, bool $thumbnail = false, bool $animated = false): array
    {
        $fileRaw = File::query()
            ->withTrashed()
            ->where('user_id', $userId)
            ->where('uid', $uid)
            ->firstOrFail();
        $disk = Storage::disk($fileRaw->disk);
        $path = $thumbnail ? ($animated ? $fileRaw->thumbnail_animated_path : $fileRaw->thumbnail_path) : $fileRaw->path;

        if (! $path || ! $disk->exists($path)) {
            throw new FileNotFoundException;
        }

        $path = $disk->path($path);
        $name = $fileRaw->name;
        $mimeType = $thumbnail ? 'image/webp' : $fileRaw->mime_type;

        return [
            'path' => $path,
            'name' => $name,
            'mimeType' => $mimeType,
        ];
    }

    /** @return array{path: string, name: string, mimeType: string}|array{path: null, contents: string, name: string, mimeType: string} */
    public function prepareDownload(int $userId, string $uid, string $format): array
    {
        $fileRaw = $this->getFile($userId, $uid);
        $disk = Storage::disk($fileRaw->disk);

        if (! $fileRaw->path || ! $disk->exists($fileRaw->path)) {
            throw new FileNotFoundException;
        }

        $path = $disk->path($fileRaw->path);

        $name = $fileRaw->name;
        $mimeType = $fileRaw->mime_type;

        if ($format === 'original') {
            return [
                'path' => $path,
                'name' => $name,
                'mimeType' => $mimeType,
            ];
        }

        if (! str_starts_with($fileRaw->mime_type, 'image/')) {
            throw new InvalidArgumentException('Image variations are only available for photos.');
        }

        $resolution = Str::before($format, '-');
        $encoding = Str::after($format, '-');
        $variant = collect(FileHelper::imageResolutions($fileRaw->width, $fileRaw->height))->firstWhere('value', $resolution);

        if ($variant === null || ! in_array($encoding, ['source', 'png', 'jpg'], true)) {
            throw new InvalidArgumentException('This image resolution is not available for this file.');
        }

        $extension = $encoding === 'source' ? strtolower($fileRaw->extension) : $encoding;
        $mimeType = $encoding === 'source' ? $fileRaw->mime_type : ($encoding === 'png' ? 'image/png' : 'image/jpeg');

        $contents = FileHelper::generateImageVariation($path, max($variant['width'], $variant['height']), $extension);
        $name = pathinfo($fileRaw->name, PATHINFO_FILENAME).'-'.Str::before($format, '-').'.'.$extension;
        $path = null;

        return [
            'path' => $path,
            'contents' => $contents,
            'name' => $name,
            'mimeType' => $mimeType,
        ];
    }

    /** @param list<string> $uids */
    public function prepareMultipleDownload(int $userId, array $uids): string
    {
        $files = File::query()
            ->where('user_id', $userId)
            ->whereIn('uid', $uids)
            ->get();

        if ($files->count() !== count($uids)) {
            throw (new ModelNotFoundException)->setModel(File::class);
        }

        $folderIds = $files->where('mime_type', 'inode/directory')->modelKeys();
        $downloadFolderChildrenRaw = $this->getDownloadFolderChildren(userId: $userId, folderIds: $folderIds);

        $path = tempnam(sys_get_temp_dir(), 'paragon-files-');

        if ($path === false) {
            throw new RuntimeException('Unable to create the download archive.');
        }

        try {
            $archive = new ZipArchive;

            if ($archive->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                throw new RuntimeException('Unable to open the download archive.');
            }

            try {
                $pending = [[
                    'prefix' => '',
                    'files' => $files->all(),
                    'ancestors' => [],
                ]];

                while ($pending !== []) {
                    ['prefix' => $prefix, 'files' => $siblings, 'ancestors' => $ancestors] = array_pop($pending);
                    $names = [];

                    foreach ($siblings as $file) {
                        $name = basename(str_replace(['\\', "\0"], ['/', ''], $file->name));

                        if (rtrim($name, ' .') === '' || preg_match('/^[a-z]:/i', $name) === 1) {
                            $name = $file->uid;
                        }

                        $originalName = $name;
                        $suffix = 1;

                        while (isset($names[strtolower($name)])) {
                            $name = $suffix++.'-'.$originalName;
                        }

                        $names[strtolower($name)] = true;
                        $archiveName = $prefix.$name;

                        if ($file->mime_type === 'inode/directory') {
                            if (isset($ancestors[$file->id])) {
                                throw new RuntimeException('Unable to download a circular folder hierarchy.');
                            }

                            if (! $archive->addEmptyDir($archiveName)) {
                                throw new RuntimeException('Unable to add a folder to the download archive.');
                            }

                            if ($downloadFolderChildrenRaw[$file->id] !== []) {
                                $pending[] = [
                                    'prefix' => $archiveName.'/',
                                    'files' => $downloadFolderChildrenRaw[$file->id],
                                    'ancestors' => $ancestors + [
                                        $file->id => true,
                                    ],
                                ];
                            }

                            continue;
                        }

                        $disk = Storage::disk($file->disk);

                        if (! $disk->exists($file->path)) {
                            throw new FileNotFoundException;
                        }

                        if (! $archive->addFile($disk->path($file->path), $archiveName)) {
                            throw new RuntimeException('Unable to add a file to the download archive.');
                        }
                    }
                }
            } finally {
                if (! $archive->close()) {
                    throw new RuntimeException('Unable to finish the download archive.');
                }
            }

            clearstatcache(true, $path);

            return $path;
        } catch (Throwable $exception) {
            if (is_file($path)) {
                unlink($path);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<int, array-key>  $folderIds
     * @return array<int, list<File>>
     */
    private function getDownloadFolderChildren(int $userId, array $folderIds): array
    {
        $downloadFolderChildrenRaw = [];

        while ($folderIds !== []) {
            foreach ($folderIds as $folderId) {
                $downloadFolderChildrenRaw[$folderId] = [];
            }

            $children = File::query()
                ->where('user_id', $userId)
                ->whereIntegerInRaw('parent_id', $folderIds)
                ->orderBy('id')
                ->get();

            $folderIds = [];

            foreach ($children as $child) {
                $downloadFolderChildrenRaw[(int) $child->parent_id][] = $child;

                if ($child->mime_type === 'inode/directory' && ! isset($downloadFolderChildrenRaw[$child->id])) {
                    $folderIds[] = $child->id;
                }
            }
        }

        return $downloadFolderChildrenRaw;
    }

    /** @return array{width: int, height: int}|null */
    private function getFileDimensions(int $fileId): ?array
    {
        $file = File::query()
            ->withTrashed()
            ->findOrFail($fileId);
        if ($file->width && $file->height) {
            return null;
        }

        $path = Storage::disk($file->disk)->path($file->path);

        return match (true) {
            str_starts_with($file->mime_type, 'image/') => FileHelper::readImageDimensions($path),
            str_starts_with($file->mime_type, 'video/'), in_array($file->extension, ['mp4', 'mov'], true) => FileHelper::readVideoDimensions($path),
            default => null,
        };

    }

    /** @param array{width: int, height: int} $dimensions */
    private function storeFileDimensions(int $fileId, array $dimensions): void
    {
        $file = File::query()
            ->withTrashed()
            ->findOrFail($fileId);

        if (! $file->update($dimensions)) {
            throw new RuntimeException('Unable to save the file dimensions.');
        }
    }

    /** @return array{updated: int, failed: int} */
    public function backfillFileDimensions(): array
    {
        $updated = 0;
        $failed = 0;
        $files = File::query()
            ->where(function ($query): void {
                $query->where('mime_type', 'like', 'image/%')
                    ->orWhere('mime_type', 'like', 'video/%')
                    ->orWhereIn('extension', ['mp4', 'mov']);
            })
            ->where(function ($query): void {
                $query->whereNull('width')->orWhereNull('height');
            })
            ->lazyById(100);

        foreach ($files as $file) {
            try {
                $fileDimensionsRaw = $this->getFileDimensions($file->getKey());

                if ($fileDimensionsRaw !== null) {
                    $this->storeFileDimensions($file->getKey(), $fileDimensionsRaw);
                    $updated++;
                }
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

    /** @param list<string> $folderPath */
    public function uploadFile(?UploadedFile $file, int $userId, string $spaceUid, string $collectionUid, string $clientId, ?string $parentUid = null, array $folderPath = []): File
    {
        $spaceRaw = $this->spaceService->getSpace($userId, $spaceUid);
        $collectionRaw = $this->collectionService->getCollection(userId: $userId, uid: $collectionUid, spaceId: $spaceRaw->id);
        $parentId = null;

        if ($parentUid !== null) {
            $folderRaw = $this->getFolder(userId: $userId, spaceId: $spaceRaw->id, collectionId: $collectionRaw->id, uid: $parentUid);
            $parentId = $folderRaw->id;
        }

        if ($file === null) {
            return $this->resolveUploadFolder(userId: $userId, spaceUid: $spaceUid, collectionUid: $collectionUid, parentId: $parentId, folderPath: $folderPath);
        }

        if ($parentId === null && $folderPath === []) {
            throw new InvalidArgumentException('Choose a folder before uploading files, or upload a folder into this collection.');
        }

        $existingFileQuery = File::query()
            ->withTrashed()
            ->where('user_id', $userId)
            ->where('client_id', $clientId)
            ->useWritePdo();
        $existingFile = $existingFileQuery->first();

        if ($existingFile) {
            if ($existingFile->space_id !== $spaceRaw->id || $existingFile->collection_id !== $collectionRaw->id) {
                throw new InvalidArgumentException('This upload was already saved to another collection or space.');
            }

            return $existingFile;
        }

        if (! $file->isValid()) {
            throw new RuntimeException('The uploaded file is not valid.');
        }

        $this->spaceService->ensureExtensionAllowed($spaceRaw->allowed_extensions, $file->getClientOriginalName());
        $size = $file->getSize();

        if ($size === false) {
            throw new RuntimeException('Unable to determine the uploaded file size.');
        }

        if ($folderPath !== []) {
            $parentId = $this->resolveUploadFolder(userId: $userId, spaceUid: $spaceUid, collectionUid: $collectionUid, parentId: $parentId, folderPath: $folderPath)->id;
        }

        $uid = Str::uuid()->toString();
        $mimeType = $file->getMimeType() ?? 'application/octet-stream';
        $extension = $file->extension() ?: 'bin';
        $supportsThumbnail = str_starts_with($mimeType, 'image/')
            || str_starts_with($mimeType, 'video/')
            || str_starts_with($mimeType, 'audio/')
            || in_array($extension, ['mp4', 'mov', 'mp3', 'wav', 'ogg'], true);
        $directory = 'users/'.$userId.'/files';
        $filename = $uid.'.'.$extension;
        $path = $directory.'/'.$filename;
        $disk = Storage::disk('local');

        try {
            if ($disk->putFileAs($directory, $file, $filename, 'private') === false) {
                throw new RuntimeException('Unable to store the uploaded file.');
            }

            $storedFile = DB::transaction(function () use ($uid, $userId, $spaceUid, $collectionUid, $clientId, $file, $extension, $path, $mimeType, $size, $parentId, $supportsThumbnail): File {
                $this->lockFolderSizes($userId);
                $spaceRaw = $this->spaceService->getSpace($userId, $spaceUid);
                $collectionRaw = $this->collectionService->getCollection(userId: $userId, uid: $collectionUid, spaceId: $spaceRaw->id);
                $this->spaceService->ensureExtensionAllowed($spaceRaw->allowed_extensions, $file->getClientOriginalName());
                File::query()
                    ->where('user_id', $userId)
                    ->where('space_id', $spaceRaw->id)
                    ->where('collection_id', $collectionRaw->id)
                    ->where('mime_type', 'inode/directory')
                    ->whereKey($parentId)
                    ->lockForUpdate()
                    ->firstOrFail();

                $stored = File::create([
                    'uid' => $uid,
                    'user_id' => $userId,
                    'space_id' => $spaceRaw->id,
                    'collection_id' => $collectionRaw->id,
                    'client_id' => $clientId,
                    'parent_id' => $parentId,
                    'name' => $file->getClientOriginalName(),
                    'extension' => $extension,
                    'disk' => 'local',
                    'path' => $path,
                    'mime_type' => $mimeType,
                    'size' => $size,
                    'supports_thumbnail' => $supportsThumbnail,
                    'thumbnail_pending' => $supportsThumbnail,
                ]);

                $this->adjustFolderSizes($userId, $parentId, $size);

                return $stored;
            }, attempts: 3);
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
                    if ($existingFile->space_id !== $spaceRaw->id || $existingFile->collection_id !== $collectionRaw->id) {
                        throw new InvalidArgumentException('This upload was already saved to another collection or space.');
                    }

                    return $existingFile;
                }
            }

            throw $exception;
        }

        if ($storedFile->supports_thumbnail) {
            DB::afterCommit(function () use ($storedFile): void {
                try {
                    GenerateFileThumbnail::dispatch($storedFile->getKey(), $this);
                } catch (Throwable $exception) {
                    report($exception);
                    $this->completeThumbnail($storedFile->getKey());
                }
            });
        }

        return $storedFile;
    }

    /** @param list<string> $folderPath */
    private function resolveUploadFolder(int $userId, string $spaceUid, string $collectionUid, ?int $parentId, array $folderPath): File
    {
        if ($folderPath === []) {
            throw new InvalidArgumentException('An upload folder path is required.');
        }

        return Cache::lock('folder-upload:'.$userId.':'.$spaceUid.':'.$collectionUid, 30)->block(10, function () use ($userId, $spaceUid, $collectionUid, $parentId, $folderPath): File {
            return DB::transaction(function () use ($userId, $spaceUid, $collectionUid, $parentId, $folderPath): File {
                $this->lockFolderSizes($userId);
                $spaceRaw = $this->spaceService->getSpace($userId, $spaceUid);
                $collectionRaw = $this->collectionService->getCollection(userId: $userId, uid: $collectionUid, spaceId: $spaceRaw->id);
                $parent = $parentId === null ? null : File::query()
                    ->where('user_id', $userId)
                    ->where('space_id', $spaceRaw->id)
                    ->where('collection_id', $collectionRaw->id)
                    ->whereKey($parentId)
                    ->lockForUpdate()
                    ->firstOrFail();

                foreach ($folderPath as $name) {
                    $folderRaw = File::query()
                        ->where('user_id', $userId)
                        ->where('space_id', $spaceRaw->id)
                        ->where('collection_id', $collectionRaw->id)
                        ->where('parent_id', $parent?->id)
                        ->where('mime_type', 'inode/directory')
                        ->where('name', $name)
                        ->orderBy('id')
                        ->lockForUpdate()
                        ->first();

                    if ($folderRaw === null) {
                        $uid = (string) Str::uuid();
                        $this->store(userId: $userId, spaceUid: $spaceUid, collectionUid: $collectionUid, name: $name, parentUid: $parent?->uid, uid: $uid);
                        $folderRaw = $this->getFolder(userId: $userId, spaceId: $spaceRaw->id, collectionId: $collectionRaw->id, uid: $uid);
                    }

                    $parent = $folderRaw;
                }

                return $parent;
            }, attempts: 3);
        });
    }

    /** @return array{spaceUid: string, collectionUid: string} */
    public function getFileDestination(int $userId, string $uid): array
    {
        $fileRaw = $this->getFile($userId, $uid);
        $spaceUid = $fileRaw->space->uid;
        $collectionUid = $fileRaw->collection->uid;
        $destination = [
            'spaceUid' => $spaceUid,
            'collectionUid' => $collectionUid,
        ];

        return $destination;
    }

    /** @param list<string> $uids */
    public function deleteMultiple(int $userId, array $uids): void
    {
        DB::transaction(function () use ($userId, $uids): void {
            $this->lockFolderSizes($userId);
            $folders = File::query()
                ->where('user_id', $userId)
                ->where('mime_type', 'inode/directory')
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $files = File::query()
                ->where('user_id', $userId)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');
            $selected = $files->whereIn('uid', $uids);
            if ($selected->count() !== count($uids)) {
                throw (new ModelNotFoundException)->setModel(File::class);
            }

            $children = $files->groupBy('parent_id');
            foreach ($selected as $root) {
                $ancestor = $folders->get($root->parent_id);
                $visited = [];
                while ($ancestor !== null && ! $selected->has($ancestor->id)) {
                    if (isset($visited[$ancestor->id])) {
                        throw new RuntimeException('Unable to trash items in a circular folder hierarchy.');
                    }

                    $visited[$ancestor->id] = true;
                    $ancestor = $folders->get($ancestor->parent_id);
                }

                if ($ancestor !== null) {
                    continue;
                }

                $this->adjustFolderSizes($userId, $root->parent_id, -$root->size);

                $pending = [$root];
                while ($pending !== []) {
                    $file = array_pop($pending);
                    foreach ($children->get($file->id, []) as $child) {
                        $pending[] = $child;
                    }

                    $file->trash_root_uid = $file->id === $root->id ? null : $root->uid;
                    $file->save();
                    $file->delete();
                }
            }
        }, attempts: 3);
    }

    /**
     * @param  list<string>  $types
     * @return Collection<int, File>
     */
    public function getTrash(int $userId, int $spaceId, ?string $search = null, array $types = [], string $sortBy = 'created_at', string $sortDirection = 'desc'): Collection
    {
        if (! in_array($sortDirection, ['asc', 'desc'], true)) {
            throw new InvalidArgumentException('The sort direction must be asc or desc.');
        }

        $files = File::query()
            ->with(['collection:id,uid,space_id,name,position,created_at,updated_at', 'tags:id,name,category,code'])
            ->onlyTrashed()
            ->where('user_id', $userId)
            ->where('space_id', $spaceId)
            ->whereNull('trash_root_uid');

        if ($search !== null && $search !== '') {
            $files->whereLike('name', '%'.$search.'%');
        }

        if ($types !== []) {
            $extensions = [];

            foreach ($types as $type) {
                if ($type !== 'folder') {
                    $extensions[] = substr($type, 10);
                }
            }

            $files->where(function (Builder $query) use ($types, $extensions): void {
                $query->where(function (Builder $query) use ($extensions): void {
                    $query->where('mime_type', '!=', 'inode/directory')
                        ->whereIn(DB::raw('LOWER(extension)'), $extensions);
                });

                if (in_array('folder', $types, true)) {
                    $query->orWhere('mime_type', 'inode/directory');
                }
            });
        }

        $sortColumn = match ($sortBy) {
            'name' => DB::raw('LOWER(name)'),
            'type' => DB::raw("CASE
                WHEN mime_type = 'inode/directory' THEN 'folder'
                WHEN mime_type LIKE 'image/%' THEN 'image'
                WHEN mime_type LIKE 'video/%' OR extension IN ('mp4', 'mov') THEN 'video'
                WHEN mime_type LIKE 'audio/%' OR extension IN ('mp3', 'wav', 'ogg') THEN 'audio'
                ELSE 'file'
            END"),
            'size' => 'size',
            'created_at' => 'created_at',
            default => throw new InvalidArgumentException('The requested sort field is not supported.'),
        };

        return $files
            ->orderByRaw('CASE WHEN mime_type = ? THEN 0 ELSE 1 END', ['inode/directory'])
            ->orderBy($sortColumn, $sortDirection)
            ->orderByRaw('CASE WHEN mime_type = ? THEN LOWER(name) END ASC', ['inode/directory'])
            ->latest()
            ->orderByDesc('id')
            ->get();
    }

    public function restore(int $userId, string $uid, ?string $destinationFolderUid = null): void
    {
        $this->restoreMultiple(userId: $userId, uids: [$uid], destinationFolderUid: $destinationFolderUid);
    }

    /** @param list<string> $uids */
    public function restoreMultiple(int $userId, array $uids, ?string $destinationFolderUid = null): void
    {
        Cache::lock('files-trash:'.$userId, 600)->block(5, function () use ($userId, $uids, $destinationFolderUid): void {
            DB::transaction(function () use ($userId, $uids, $destinationFolderUid): void {
                $this->lockFolderSizes($userId);
                $roots = File::query()
                    ->onlyTrashed()
                    ->where('user_id', $userId)
                    ->whereNull('trash_root_uid')
                    ->whereIn('uid', $uids)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get();

                if ($roots->count() !== count($uids)) {
                    throw (new ModelNotFoundException)->setModel(File::class);
                }

                $destination = $destinationFolderUid === null ? null : File::query()
                    ->with('space:id,uid,user_id,name,allowed_extensions,created_at,updated_at')
                    ->where('user_id', $userId)
                    ->where('uid', $destinationFolderUid)
                    ->where('mime_type', 'inode/directory')
                    ->lockForUpdate()
                    ->first();

                if ($destinationFolderUid !== null && $destination === null) {
                    throw new InvalidArgumentException('Choose an available folder for the restored files.');
                }

                $rootUids = $roots->pluck('uid')->all();
                $parents = File::query()
                    ->withTrashed()
                    ->where('user_id', $userId)
                    ->whereIn('id', $roots->pluck('parent_id')->filter()->unique()->all())
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($roots as $root) {
                    $parent = $parents->get($root->parent_id);
                    if ($parent === null || $parent->space_id !== $root->space_id || $parent->collection_id !== $root->collection_id || ($parent->trashed() && ! in_array($parent->trash_root_uid ?? $parent->uid, $rootUids, true))) {
                        if ($root->mime_type === 'inode/directory') {
                            $root->parent_id = null;
                        } else {
                            if ($destination === null) {
                                throw new InvalidArgumentException('The original folder is no longer available. Choose a folder for these restored files.');
                            }

                            if ($destination->space_id !== $root->space_id) {
                                $this->spaceService->ensureExtensionAllowed($destination->space->allowed_extensions, $root->name);
                            }
                            $root->parent_id = $destination->id;
                            $root->space_id = $destination->space_id;
                            $root->collection_id = $destination->collection_id;
                        }
                    }

                    if (! $root->restore()) {
                        throw new RuntimeException('Unable to restore the file record.');
                    }
                }

                File::query()
                    ->onlyTrashed()
                    ->where('user_id', $userId)
                    ->whereIn('trash_root_uid', $rootUids)
                    ->update([
                        'deleted_at' => null,
                        'trash_root_uid' => null,
                    ]);

                foreach ($roots as $root) {
                    $this->adjustFolderSizes($userId, $root->parent_id, $root->size);
                }
            }, attempts: 3);
        });
    }

    public function purge(int $userId, string $uid): void
    {
        $this->purgeMultiple(userId: $userId, uids: [$uid]);
    }

    /** @param list<string> $uids */
    public function purgeMultiple(int $userId, array $uids): void
    {
        Cache::lock('files-trash:'.$userId, 600)->block(5, function () use ($userId, $uids): void {
            $roots = File::query()
                ->onlyTrashed()
                ->where('user_id', $userId)
                ->whereNull('trash_root_uid')
                ->whereIn('uid', $uids)
                ->orderBy('id')
                ->get();

            if ($roots->count() !== count($uids)) {
                throw (new ModelNotFoundException)->setModel(File::class);
            }

            foreach ($roots as $root) {
                $descendants = File::query()
                    ->onlyTrashed()
                    ->where('user_id', $userId)
                    ->where('trash_root_uid', $root->uid)
                    ->get();

                foreach ($descendants->push($root) as $file) {
                    Cache::lock('files:'.$file->id, 120)->block(5, function () use ($file): void {
                        $file = File::query()
                            ->onlyTrashed()
                            ->find($file->id);
                        if ($file === null) {
                            return;
                        }

                        $disk = Storage::disk($file->disk);
                        foreach ([$file->thumbnail_path, $file->thumbnail_animated_path, $file->path] as $path) {
                            if ($path && ! $disk->delete($path)) {
                                throw new RuntimeException('Unable to delete the stored file.');
                            }
                        }

                        if (! $file->forceDelete()) {
                            throw new RuntimeException('Unable to delete the file record.');
                        }
                    });
                }
            }
        });
    }

    public function generateThumbnail(int $fileId): void
    {
        Cache::lock('files:'.$fileId, 120)->block(5, function () use ($fileId): void {
            $file = File::query()
                ->withTrashed()
                ->find($fileId);

            if (! $file || ! $file->thumbnail_pending) {
                return;
            }

            $disk = Storage::disk($file->disk);
            $path = $disk->path($file->path);
            $isVideo = str_starts_with($file->mime_type, 'video/') || in_array($file->extension, ['mp4', 'mov'], true);
            $isAudio = str_starts_with($file->mime_type, 'audio/') || in_array($file->extension, ['mp3', 'wav', 'ogg'], true);

            try {
                $fileDimensionsRaw = $this->getFileDimensions($file->getKey());

                if ($fileDimensionsRaw !== null) {
                    $this->storeFileDimensions($file->getKey(), $fileDimensionsRaw);
                }
            } catch (Throwable $exception) {
                if (! $isVideo) {
                    throw $exception;
                }

                report($exception);
            }

            if (($isVideo || $isAudio) && $file->duration === null) {
                $file->update($isVideo
                    ? [
                        'duration' => FileHelper::readMediaDuration($path),
                    ]
                    : FileHelper::readAudioMetadata($path));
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
        $file = File::query()
            ->withTrashed()
            ->find($fileId);

        if ($file === null) {
            return;
        }

        $updated = File::query()
            ->withTrashed()
            ->whereKey($fileId)
            ->where('thumbnail_pending', true)
            ->update([
                'thumbnail_pending' => false,
            ]);

        if ($updated) {
            SpaceItemUpdateService::publish($file->user_id, $file->space_id);
        }
    }
}

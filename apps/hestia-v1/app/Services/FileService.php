<?php

namespace App\Services;

use App\Helpers\FileHelper;
use App\Models\Category;
use App\Models\File;
use App\Models\File as FileRecord;
use App\Support\DirectorySupport;
use FilesystemIterator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use Symfony\Component\HttpFoundation\Response;
use ZipStream\ZipStream;

class FileService
{
    public static function getDefaultCategoryByModule(string $module): ?Category
    {
        return Category::where('module', $module)
            ->where('is_default', true)
            ->first();
    }

    public static function updateEntry(string $uid, ?string $name = null, ?string $path = null, ?string $mimeType = null, ?int $size = null, ?string $extension = null, ?int $categoryId = null, ?array $metadata = null): array
    {
        try {
            $updates = array_filter(
                compact('name', 'path', 'mime_type', 'size', 'extension', 'category_id', 'metadata'),
                fn ($v) => $v !== null
            );

            // Rename keys to snake_case for the model
            if ($mimeType !== null) {
                $updates['mime_type'] = $mimeType;
            }

            if ($categoryId !== null) {
                $updates['category_id'] = $categoryId;
            }

            unset($updates['mime_type'], $updates['category_id']);

            $finalUpdates = [];

            if ($name !== null) {
                $finalUpdates['name'] = $name;
            }

            if ($path !== null) {
                $finalUpdates['path'] = $path;
            }

            if ($mimeType !== null) {
                $finalUpdates['mime_type'] = $mimeType;
            }

            if ($size !== null) {
                $finalUpdates['size'] = $size;
            }

            if ($extension !== null) {
                $finalUpdates['extension'] = $extension;
            }

            if ($categoryId !== null) {
                $finalUpdates['category_id'] = $categoryId;
            }

            if ($metadata !== null) {
                $finalUpdates['metadata'] = $metadata;
            }

            FileRecord::where('uid', $uid)->update($finalUpdates);

            return ['success' => true, 'message' => 'Entry updated successfully'];
        } catch (\Throwable $e) {
            Log::error('[FileService] updateEntry error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to update entry'];
        }
    }

    public static function detectMime(string $diskPath): ?string
    {
        if (! file_exists($diskPath)) {
            return null;
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($diskPath);

        return $mime ?: null;
    }

    public static function isAudio(?string $mime): bool
    {
        return $mime !== null && str_starts_with($mime, 'audio/');
    }

    public static function isImage(?string $mime): bool
    {
        return $mime !== null && str_starts_with($mime, 'image/');
    }

    public static function isVideo(?string $mime): bool
    {
        return $mime !== null && str_starts_with($mime, 'video/');
    }

    public static function isPdf(?string $mime): bool
    {
        return $mime === 'application/pdf';
    }

    //
    //
    //
    //
    //
    //
    //
    //

    public static function isValidFolderUid(string $folderUid): bool
    {
        return FileRecord::where('uid', $folderUid)->where('is_folder', true)->exists();
    }

    public static function getFileByUid(string $uid): ?array
    {
        $row = FileRecord::where('uid', $uid)->first();

        if (! $row) {
            return null;
        }

        return [
            'uid' => $row->uid,
            'name' => $row->name,
            'slug' => $row->slug,
            'extension' => $row->extension,
            'path' => $row->path,
            'mimeType' => $row->mime_type,
            'size' => $row->size,
            'metadata' => $row->metadata,
            'isFolder' => $row->is_folder,
            'updatedAt' => $row->updated_at,
            'thumbUrl' => FileHelper::getThumbUrl($row->uid),
        ];
    }

    public static function getFileByPath(?string $categoryUid, string $path)
    {
        $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

        return FileRecord::query()
            ->when($categoryId, fn ($q) => $q->where('category_id', $categoryId))
            ->where('path', $path)
            ->first();
    }

    public static function checkIfFolderExists(string $categoryUid, ?string $parentFolderUid, string $folderName): array
    {
        $category = Category::where('uid', $categoryUid)->first();

        if (! $category) {
            return ['success' => false, 'message' => 'Category not found'];
        }

        $parentPath = '';

        if ($parentFolderUid) {
            $parentFolder = FileRecord::where('uid', $parentFolderUid)->where('is_folder', true)->first();
            $parentPath = $parentFolder ? $parentFolder->path : '';
        }

        $folderPath = $parentPath ? "{$parentPath}/{$folderName}" : $folderName;

        $existing = FileRecord::where('category_id', $category->id)
            ->where('path', $folderPath)
            ->where('is_folder', true)
            ->exists();

        if ($existing) {
            return ['success' => false, 'message' => 'Folder already exists'];
        }

        return ['success' => true, 'message' => 'Folder available'];
    }

    public static function uploadFile(UploadedFile $file, string $categoryUid, ?string $targetFolderUid = null, ?array $metadata = null): array
    {
        $category = Category::where('uid', $categoryUid)->first();
        if (! $category) {
            return ['success' => false, 'message' => 'Category not found'];
        }

        $originalName = $file->getClientOriginalPath() ?: $file->getClientOriginalName();
        $baseName = basename($originalName);
        $ext = strtolower(pathinfo($baseName, PATHINFO_EXTENSION)) ?: null;
        $nameWithoutExt = $ext ? substr($baseName, 0, -(strlen($ext) + 1)) : $baseName;
        $folderLevels = str_contains($originalName, '/') ? explode('/', dirname($originalName)) : [];

        $relativePath = '';
        $parentRecord = null;

        if ($targetFolderUid) {
            $parentRecord = FileRecord::where('uid', $targetFolderUid)->where('is_folder', true)->first();
            if (! $parentRecord) {
                return ['success' => false, 'message' => 'Invalid target folder'];
            }
            $relativePath = $parentRecord->path;
            Log::info('[FileService] target folder resolved', ['relativePath' => $relativePath]);
        }

        $disk = Storage::disk('data');

        // Compute the real final path accounting for subfolder levels
        $subfolderPath = $relativePath;
        foreach ($folderLevels as $level) {
            $subfolderPath = $subfolderPath ? "{$subfolderPath}/{$level}" : $level;
        }
        $realFinalRelativePath = $subfolderPath ? "{$subfolderPath}/{$baseName}" : $baseName;

        if ($disk->exists("{$category->module}/{$category->slug}/{$realFinalRelativePath}")) {
            return ['success' => false, 'message' => 'A file with that name already exists on disk'];
        }

        if (FileRecord::where('category_id', $category->id)->where('path', $realFinalRelativePath)->exists()) {
            return ['success' => false, 'message' => 'A file with that name already exists in the database'];
        }

        $rollbackTasks = [];
        $currentRelativePath = $relativePath;

        try {
            // Create folder structure
            foreach ($folderLevels as $folderName) {
                $newRelativePath = $currentRelativePath ? "{$currentRelativePath}/{$folderName}" : $folderName;
                $folderDiskPath = "{$category->module}/{$category->slug}/{$newRelativePath}";

                if (! $disk->exists($folderDiskPath)) {
                    Log::info('[FileService] creating folder on disk', ['folderDiskPath' => $folderDiskPath]);
                    $disk->makeDirectory($folderDiskPath);
                    $rollbackTasks[] = function () use ($disk, $folderDiskPath) {
                        $disk->deleteDirectory($folderDiskPath);
                    };
                }

                $folder = FileRecord::firstOrCreate(
                    [
                        'category_id' => $category->id,
                        'path' => $newRelativePath,
                        'is_folder' => true,
                    ],
                    [
                        'uid' => Str::uuid()->toString(),
                        'name' => $folderName,
                        'slug' => Str::slug($folderName).'-'.uniqid(),
                        'extension' => null,
                        'mime_type' => null,
                        'size' => 0,
                        'metadata' => null,
                        'parent_id' => $parentRecord?->id,
                    ]
                );

                Log::info('[FileService] folder record created/found', ['folderUid' => $folder->uid, 'path' => $newRelativePath, 'wasRecentlyCreated' => $folder->wasRecentlyCreated]);

                if ($folder->wasRecentlyCreated) {
                    $folderUid = $folder->uid;
                    $rollbackTasks[] = function () use ($folderUid) {
                        FileRecord::where('uid', $folderUid)->forceDelete();
                    };
                }

                $parentRecord = $folder;
                $currentRelativePath = $newRelativePath;
            }

            // Write file
            $finalRelativePath = $currentRelativePath ? "{$currentRelativePath}/{$baseName}" : $baseName;
            $diskPath = "{$category->module}/{$category->slug}/{$finalRelativePath}";

            Log::info('[FileService] writing file', ['diskPath' => $diskPath]);

            $disk->makeDirectory(dirname($diskPath));
            $disk->putFileAs(dirname($diskPath), $file, $baseName);

            $rollbackTasks[] = function () use ($disk, $diskPath) {
                $disk->delete($diskPath);
            };

            $uid = Str::uuid()->toString();
            $fullPath = $disk->path($diskPath);
            $mimeType = self::detectMime($fullPath);
            $thumbDiskPath = "thumbs/{$uid}";
            $thumbFullPath = $disk->path($thumbDiskPath);

            Log::info('[FileService] file written', ['uid' => $uid, 'mimeType' => $mimeType, 'fullPath' => $fullPath]);

            if ($mimeType && self::isImage($mimeType)) {
                Log::info('[FileService] generating image thumbnail');
                FileHelper::generateImageThumbnail(file_get_contents($fullPath), $thumbFullPath);
            } elseif ($mimeType && self::isVideo($mimeType)) {
                Log::info('[FileService] generating video thumbnail');
                FileHelper::generateVideoThumbnail($fullPath, $thumbFullPath);
            } elseif ($mimeType && self::isAudio($mimeType)) {
                Log::info('[FileService] generating audio thumbnail');
                FileHelper::generateAudioThumbnail($fullPath, $thumbFullPath);
            } elseif ($mimeType && self::isPdf($mimeType)) {
                Log::info('[FileService] generating pdf thumbnail');
                FileHelper::generatePDFThumbnail(file_get_contents($fullPath), $thumbFullPath);
            }

            $rollbackTasks[] = function () use ($disk, $thumbDiskPath) {
                $disk->delete($thumbDiskPath);
            };

            FileRecord::create([
                'uid' => $uid,
                'category_id' => $category->id,
                'name' => $nameWithoutExt,
                'slug' => Str::slug($nameWithoutExt),
                'extension' => $ext,
                'path' => $finalRelativePath,
                'mime_type' => $mimeType,
                'size' => $file->getSize() ?: 0,
                'is_folder' => false,
                'metadata' => $metadata,
                'parent_id' => $parentRecord?->id,
            ]);

            Log::info('[FileService] file record created', ['uid' => $uid, 'path' => $finalRelativePath]);

            $rollbackTasks[] = function () use ($uid) {
                FileRecord::where('uid', $uid)->forceDelete();
            };

            return ['success' => true, 'message' => 'File uploaded successfully', 'uid' => $uid];
        } catch (\Throwable $e) {
            Log::error('[FileService] uploadFile failed', ['error' => $e->getMessage()]);

            foreach (array_reverse($rollbackTasks) as $task) {
                try {
                    $task();
                } catch (\Throwable $rollbackErr) {
                    Log::error('[FileService] Rollback task failed', ['error' => $rollbackErr->getMessage()]);
                }
            }

            return ['success' => false, 'message' => 'Upload failed. Changes rolled back'];
        }
    }

    public static function storeFolder(string $categoryUid, string $name, ?string $parentFolderUid = null, ?array $metadata = null): array
    {
        if (! trim($name)) {
            return ['success' => false, 'message' => 'Folder name is required'];
        }

        $category = Category::where('uid', $categoryUid)->first();
        if (! $category) {
            return ['success' => false, 'message' => 'Category not found'];
        }

        $parentRecord = null;
        $parentPath = '';

        if ($parentFolderUid) {
            $parentRecord = FileRecord::where('uid', $parentFolderUid)->where('is_folder', true)->first();
            if (! $parentRecord) {
                return ['success' => false, 'message' => 'Invalid parent folder'];
            }
            $parentPath = $parentRecord->path;
        }

        $newPath = $parentPath ? "{$parentPath}/{$name}" : $name;
        $diskPath = "{$category->module}/{$category->slug}/{$newPath}";
        $disk = Storage::disk('data');

        if ($disk->exists($diskPath)) {
            return ['success' => false, 'message' => 'A folder with that name already exists on disk'];
        }

        if (FileRecord::where('category_id', $category->id)->where('path', $newPath)->exists()) {
            return ['success' => false, 'message' => 'A folder with that name already exists in the database'];
        }

        if (! $disk->makeDirectory($diskPath)) {
            return ['success' => false, 'message' => 'Failed to create folder on disk'];
        }

        try {
            FileRecord::create([
                'uid' => Str::uuid()->toString(),
                'category_id' => $category->id,
                'name' => $name,
                'slug' => Str::slug($name),
                'extension' => null,
                'path' => $newPath,
                'mime_type' => null,
                'size' => 0,
                'is_folder' => true,
                'metadata' => $metadata,
                'parent_id' => $parentRecord?->id,
            ]);

            return ['success' => true, 'message' => 'Folder created successfully'];
        } catch (\Throwable $e) {
            $disk->deleteDirectory($diskPath);
            Log::error('[FileService] storeFolder DB failed', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to create folder in database'];
        }
    }

    public static function renameFile(string $uid, string $newName): array
    {
        if (! trim($newName)) {
            return ['success' => false, 'message' => 'Name is required'];
        }

        $file = FileRecord::where('uid', $uid)->first();
        if (! $file) {
            return ['success' => false, 'message' => 'File not found'];
        }

        if ($newName === $file->name) {
            return ['success' => false, 'message' => 'Name is already the same'];
        }

        $category = Category::find($file->category_id);
        if (! $category) {
            return ['success' => false, 'message' => 'Category not found'];
        }

        $parentPath = $file->parent_id
            ? FileRecord::find($file->parent_id)?->path ?? ''
            : '';
        $finalName = ! $file->is_folder && $file->extension ? "{$newName}.{$file->extension}" : $newName;
        $newPath = $parentPath ? "{$parentPath}/{$finalName}" : $finalName;

        $oldDiskPath = "{$category->module}/{$category->slug}/{$file->path}";
        $newDiskPath = "{$category->module}/{$category->slug}/{$newPath}";

        if (FileRecord::where('category_id', $file->category_id)->where('path', $newPath)->exists()) {
            return ['success' => false, 'message' => 'A file with that name already exists in the target location'];
        }

        $disk = Storage::disk('data');

        if ($disk->exists($newDiskPath)) {
            return ['success' => false, 'message' => 'A file with that name already exists on disk'];
        }

        if (! $disk->move($oldDiskPath, $newDiskPath)) {
            return ['success' => false, 'message' => 'Failed to rename on disk'];
        }

        try {
            DB::transaction(function () use ($file, $newName) {
                $file->update([
                    'name' => $newName,
                    'slug' => Str::slug($newName),
                ]);

                self::rebuildPaths($file);
            });
        } catch (\Throwable $e) {
            $disk->move($newDiskPath, $oldDiskPath);
            Log::error('[FileService] renameFile DB failed', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to rename in database'];
        }

        return ['success' => true, 'message' => 'File renamed successfully'];
    }

    public static function moveFile(string $uid, string $targetUid): array
    {
        $entry = FileRecord::where('uid', $uid)->first();
        if (! $entry) {
            return ['success' => false, 'message' => 'Entry not found'];
        }

        $sourceCategory = Category::find($entry->category_id);
        if (! $sourceCategory) {
            return ['success' => false, 'message' => 'Source category not found'];
        }

        // --- Resolve target --------------------------------------------------
        $targetFolder = FileRecord::where('uid', $targetUid)->where('is_folder', true)->first();

        if ($targetFolder) {
            $targetPath = $targetFolder->path;
            $newParentId = $targetFolder->id;
            $newCategoryId = $targetFolder->category_id;
            $targetCategory = Category::find($targetFolder->category_id);

            if (! $targetCategory) {
                return ['success' => false, 'message' => 'Target folder category not found'];
            }
        } else {
            $targetCategory = Category::where('uid', $targetUid)->first();

            if (! $targetCategory) {
                return ['success' => false, 'message' => 'Invalid target'];
            }

            if (! $entry->is_folder) {
                return ['success' => false, 'message' => 'Files can only be moved into folders'];
            }

            $targetPath = '';
            $newParentId = null;
            $newCategoryId = $targetCategory->id;
        }

        // --- Sanity checks ---------------------------------------------------
        if ($entry->is_folder) {
            if ($targetFolder && $targetFolder->id === $entry->id) {
                return ['success' => false, 'message' => 'Cannot move a folder into itself'];
            }

            if ($targetFolder && in_array($targetFolder->id, self::collectDescendantIds($entry->id))) {
                return ['success' => false, 'message' => 'Cannot move a folder into itself'];
            }
        }

        $segment = (! $entry->is_folder && $entry->extension)
            ? "{$entry->name}.{$entry->extension}"
            : $entry->name;
        $newPath = $targetPath ? "{$targetPath}/{$segment}" : $segment;

        $oldDiskPath = "{$sourceCategory->module}/{$sourceCategory->slug}/{$entry->path}";
        $newDiskPath = "{$targetCategory->module}/{$targetCategory->slug}/{$newPath}";

        // --- Collision checks ------------------------------------------------
        if (FileRecord::where('category_id', $newCategoryId)->where('path', $newPath)->exists()) {
            return ['success' => false, 'message' => 'An entry with that name already exists in the target location'];
        }

        $disk = Storage::disk('data');

        if ($disk->exists($newDiskPath)) {
            return ['success' => false, 'message' => 'A file with that name already exists on disk in the target location'];
        }

        // --- Physical move ---------------------------------------------------
        $disk->makeDirectory(dirname($newDiskPath));

        if (! $disk->move($oldDiskPath, $newDiskPath)) {
            return ['success' => false, 'message' => 'Failed to move file on disk'];
        }

        // --- DB update -------------------------------------------------------
        try {
            DB::transaction(function () use ($entry, $newParentId, $newCategoryId) {
                $categoryChanged = $entry->category_id !== $newCategoryId;

                $entry->update([
                    'parent_id' => $newParentId,
                    'category_id' => $newCategoryId,
                ]);

                // Rebuild paths for the moved node and all its descendants.
                self::rebuildPaths($entry);

                // Propagate category change to all descendants.
                if ($categoryChanged && $entry->is_folder) {
                    $descendantIds = self::collectDescendantIds($entry->id);

                    if (! empty($descendantIds)) {
                        FileRecord::whereIn('id', $descendantIds)->update(['category_id' => $newCategoryId]);
                    }
                }
            });
        } catch (\Throwable $e) {
            $disk->move($newDiskPath, $oldDiskPath);
            Log::error('[FileService] moveEntry DB failed', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to update database'];
        }

        return ['success' => true, 'message' => 'Moved successfully'];
    }

    public static function copyFile(string $uid, ?string $targetCategoryUid = null, ?string $targetFolderUid = null): array
    {
        if (! $targetCategoryUid && ! $targetFolderUid) {
            return ['success' => false, 'message' => 'Either targetCategoryUid or targetFolderUid must be provided'];
        }

        $sourceEntry = FileRecord::where('uid', $uid)->first();
        if (! $sourceEntry) {
            return ['success' => false, 'message' => 'Entry not found'];
        }

        $sourceCategory = Category::find($sourceEntry->category_id);
        if (! $sourceCategory) {
            return ['success' => false, 'message' => 'Source category not found'];
        }

        $targetPath = $sourceEntry->path;
        $targetCategory = null;
        $targetFolder = null;
        $newParentId = null;

        if ($targetFolderUid) {
            $targetFolder = FileRecord::where('uid', $targetFolderUid)->where('is_folder', true)->first();
            if (! $targetFolder) {
                return ['success' => false, 'message' => 'Target folder not found'];
            }

            $targetCategory = Category::find($targetFolder->category_id);
            if (! $targetCategory) {
                return ['success' => false, 'message' => 'Target category not found'];
            }

            $ext = $sourceEntry->extension ? ".{$sourceEntry->extension}" : '';
            $targetPath = "{$targetFolder->path}/{$sourceEntry->name}{$ext}";
            $newParentId = $targetFolder->id;
        } elseif ($targetCategoryUid) {
            $targetCategory = Category::where('uid', $targetCategoryUid)->first();
            if (! $targetCategory) {
                return ['success' => false, 'message' => 'Target category not found'];
            }

            // Attempt to resolve the parent folder by path in the target category.
            if (str_contains($targetPath, '/')) {
                $parentPath = implode('/', array_slice(explode('/', $targetPath), 0, -1));
                $newParentId = FileRecord::where('category_id', $targetCategory->id)
                    ->where('path', $parentPath)
                    ->where('is_folder', true)
                    ->value('id');
            }
        }

        $disk = Storage::disk('data');
        $sourceRelativePath = "{$sourceCategory->module}/{$sourceCategory->slug}/{$sourceEntry->path}";
        $targetRelativePath = "{$targetCategory->module}/{$targetCategory->slug}/{$targetPath}";

        if ($disk->exists($targetRelativePath)) {
            return ['success' => false, 'message' => 'File already exists in target location'];
        }

        $rollbackTasks = [];

        try {
            $disk->makeDirectory(dirname($targetRelativePath));
            $disk->copy($sourceRelativePath, $targetRelativePath);
            $rollbackTasks[] = function () use ($disk, $targetRelativePath) {
                $disk->delete($targetRelativePath);
            };

            $newUid = Str::uuid()->toString();
            $sourceThumbPath = "thumbs/{$sourceEntry->uid}";
            $targetThumbPath = "thumbs/{$newUid}";

            if ($disk->exists($sourceThumbPath)) {
                $disk->copy($sourceThumbPath, $targetThumbPath);
                $rollbackTasks[] = function () use ($disk, $targetThumbPath) {
                    $disk->delete($targetThumbPath);
                };
            }

            FileRecord::create([
                'uid' => $newUid,
                'category_id' => $targetCategory->id,
                'name' => $sourceEntry->name,
                'slug' => Str::slug($sourceEntry->name).'-'.uniqid(),
                'extension' => $sourceEntry->extension,
                'path' => $targetPath,
                'mime_type' => $sourceEntry->mime_type,
                'size' => $sourceEntry->size ?? 0,
                'is_folder' => false,
                'metadata' => $sourceEntry->metadata,
                'parent_id' => $newParentId,
            ]);
            $rollbackTasks[] = function () use ($newUid) {
                FileRecord::where('uid', $newUid)->forceDelete();
            };

            return ['success' => true, 'message' => 'Copy successful', 'uid' => $newUid];
        } catch (\Throwable $e) {
            Log::error('[FileService] copyFile failed', ['error' => $e->getMessage()]);

            foreach (array_reverse($rollbackTasks) as $task) {
                try {
                    $task();
                } catch (\Throwable $rollbackErr) {
                    Log::error('[FileService] Rollback task failed', ['error' => $rollbackErr->getMessage()]);
                }
            }

            return ['success' => false, 'message' => 'Failed to copy entry'];
        }
    }

    public static function streamFile(string $uid): Response
    {
        $entry = self::getFileByUid($uid);

        if (! $entry) {
            return response()->json(['message' => 'File not found'], 404);
        }

        if ($entry['isFolder']) {
            return response()->json(['message' => 'Cannot stream a folder'], 400);
        }

        $row = FileRecord::where('uid', $uid)->firstOrFail();
        $category = Category::find($row->category_id);

        if (! $category) {
            return response()->json(['message' => 'Category not found'], 404);
        }

        $filePath = implode(DIRECTORY_SEPARATOR, [$category->module, $category->slug, $entry['path']]);

        return self::getFileStream($filePath, $entry['name'], $entry['mimeType'] ?? 'application/octet-stream');
    }

    public static function getFileStream(string $relativePath, string $filename, string $mimeType): Response
    {
        $filePath = DirectorySupport::resolveFileDiskPath($relativePath);

        if (! file_exists($filePath)) {
            return response()->json(['message' => 'File missing on disk'], 404);
        }

        if (! is_file($filePath)) {
            return response()->json(['message' => 'Not a valid file'], 400);
        }

        $buffer = @file_get_contents($filePath);

        if ($buffer === false) {
            logger()->error('File read error', ['path' => $filePath]);

            return response()->json(['message' => 'Failed reading file'], 500);
        }

        return response($buffer, 200, [
            'Content-Type' => $mimeType ?: 'application/octet-stream',
            'Content-Length' => strlen($buffer),
            'Accept-Ranges' => 'bytes',
            'Content-Disposition' => "inline; filename*=UTF-8''".rawurlencode($filename),
        ]);
    }

    public static function downloadFile(string $uid): Response
    {
        $file = FileRecord::where('uid', $uid)->first();
        if (! $file) {
            abort(404, 'File not found');
        }

        $category = Category::find($file->category_id);
        if (! $category) {
            abort(404, 'Category not found');
        }

        $fullPath = "{$category->module}/{$category->slug}/{$file->path}";

        if ($file->is_folder) {
            $folderDiskPath = DirectorySupport::resolveDirPath($fullPath);
            $zipFileName = "{$file->name}.zip";

            Log::info('[downloadFile] Downloading folder', ['uid' => $uid, 'folderDiskPath' => $folderDiskPath, 'zipFileName' => $zipFileName]);

            $tmpFile = tempnam(sys_get_temp_dir(), 'hestia_zip_');
            $stream = fopen($tmpFile, 'wb');

            $zip = new ZipStream(outputStream: $stream);

            $files = new RecursiveIteratorIterator(
                new RecursiveDirectoryIterator($folderDiskPath, FilesystemIterator::SKIP_DOTS)
            );

            foreach ($files as $item) {
                if ($item->isFile()) {
                    $relativePath = substr($item->getPathname(), strlen($folderDiskPath) + 1);
                    $zip->addFileFromPath($relativePath, $item->getPathname());
                }
            }

            $zip->finish();
            fclose($stream);

            $download = response()->download($tmpFile, $zipFileName, [
                'Content-Type' => 'application/zip',
            ])->deleteFileAfterSend(true);

            Log::info('[downloadFile] Folder download headers', $download->headers->all());

            return $download;
        }

        $fileDiskPath = DirectorySupport::resolveDirPath($fullPath);
        $fileName = $file->extension ? "{$file->name}.{$file->extension}" : $file->name;

        Log::info('[downloadFile] Downloading file', ['uid' => $uid, 'fileDiskPath' => $fileDiskPath, 'fileName' => $fileName]);

        return response()->download(
            $fileDiskPath,
            $fileName,
            [
                'Content-Type' => $file->mime_type ?? 'application/octet-stream',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
            ]
        );
    }

    public static function deleteFile(string $fileUid): array
    {
        try {
            $file = FileRecord::where('uid', $fileUid)->first();
            if (! $file) {
                return ['success' => false, 'message' => 'File not found'];
            }

            $category = Category::find($file->category_id);
            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $disk = Storage::disk('data');
            $diskPath = "{$category->module}/{$category->slug}/{$file->path}";

            if ($file->is_folder) {
                $descendantIds = self::collectDescendantIds($file->id);

                if (! empty($descendantIds)) {
                    FileRecord::whereIn('id', $descendantIds)->forceDelete();
                }

                $disk->deleteDirectory($diskPath);
            } else {
                $disk->delete($diskPath);

                if ($disk->exists("thumbs/{$fileUid}")) {
                    $disk->delete("thumbs/{$fileUid}");
                }
            }

            $file->forceDelete();

            return ['success' => true, 'message' => 'File deleted successfully'];
        } catch (\Throwable $e) {
            Log::error('[FileService] deleteFile error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to delete file'];
        }
    }

    public static function updateFileThumb(string $fileUid, UploadedFile $newThumbFile): array
    {
        $file = self::getFileByUid($fileUid);
        if (! $file) {
            \Log::error('[updateFileThumb] Entry not found for uid: '.$fileUid);

            return ['success' => false, 'message' => 'Entry not found'];
        }

        if (! str_starts_with($newThumbFile->getMimeType(), 'image/')) {
            \Log::error('[updateFileThumb] Invalid file type: '.$newThumbFile->getMimeType());

            return ['success' => false, 'message' => 'Thumbnail must be an image file'];
        }

        $thumbsDir = DirectorySupport::getSystemDirectories();
        $thumbPath = $thumbsDir['THUMBS_DIR'].DIRECTORY_SEPARATOR.$fileUid.'';

        try {
            FileHelper::generateImageThumbnail($newThumbFile->getRealPath(), $thumbPath);

            \DB::table('files')
                ->where('uid', $fileUid)
                ->update([
                    'allow_thumb_regeneration' => false,
                    'updated_at' => now(),
                ]);

            return ['success' => true, 'message' => 'Thumbnail updated successfully'];
        } catch (\Throwable $e) {
            \Log::error('[updateFileThumb] FAILED: '.$e->getMessage());

            return ['success' => false, 'message' => 'Failed to update thumbnail'];
        }
    }

    public static function deleteFileThumb(string $fileUid): array
    {
        $file = self::getFileByUid($fileUid);

        if (! $file) {
            return ['success' => false, 'message' => 'File not found'];
        }

        if (! $file['isFolder']) {
            return ['success' => false, 'message' => 'Can only remove thumbnails from folders'];
        }

        $systemDirectories = DirectorySupport::getSystemDirectories();
        $thumbPath = "{$systemDirectories['THUMBS_DIR']}/{$file['uid']}";

        if (! file_exists($thumbPath)) {
            return ['success' => false, 'message' => 'Thumbnail not found'];
        }

        try {
            unlink($thumbPath);

            return ['success' => true, 'message' => 'Thumbnail removed successfully'];
        } catch (\Throwable $e) {
            \Log::error('Remove thumb error: '.$e->getMessage());

            return ['success' => false, 'message' => 'Failed to remove thumbnail'];
        }
    }

    private static function rebuildPaths(FileRecord $node): void
    {
        $segment = (! $node->is_folder && $node->extension)
            ? "{$node->name}.{$node->extension}"
            : $node->name;

        $parent = $node->parent_id ? FileRecord::find($node->parent_id) : null;
        $newPath = $parent ? "{$parent->path}/{$segment}" : $segment;

        if ($node->path !== $newPath) {
            $node->path = $newPath;
            $node->save();
        }

        FileRecord::where('parent_id', $node->id)
            ->get()
            ->each(fn (FileRecord $child) => self::rebuildPaths($child));
    }

    private static function collectDescendantIds(int $parentId): array
    {
        $ids = [];

        FileRecord::where('parent_id', $parentId)
            ->select('id')
            ->get()
            ->each(function (FileRecord $child) use (&$ids) {
                $ids[] = $child->id;
                $ids = array_merge($ids, self::collectDescendantIds($child->id));
            });

        return $ids;
    }

    // /
    // /
    // /
    // /
    // /
    // /
    // /

    public static function getBreadcrumbs(array $sidebarItems, string $targetUid): array
    {
        $search = function (array $items, array $path) use (&$search, $targetUid): ?array {
            foreach ($items as $item) {
                $current = [...$path, ['uid' => $item['uid'], 'name' => $item['name']]];

                if ($item['uid'] === $targetUid) {
                    return $current;
                }

                if (! empty($item['children'])) {
                    $result = $search($item['children'], $current);
                    if ($result !== null) {
                        return $result;
                    }
                }
            }

            return null;
        };

        return $search($sidebarItems, []) ?? [];
    }

    public static function getSidebarItems(string $module): array
    {
        $allCategories = Category::query()
            ->select('id', 'uid', 'name')
            ->where('module', $module)
            ->orderBy('order')
            ->get();

        if ($allCategories->isEmpty()) {
            return [];
        }

        $categoryIds = $allCategories->pluck('id');

        // Get all folders
        $folders = File::query()
            ->select('id', 'uid', 'name', 'category_id', 'parent_id')
            ->where('is_folder', true)
            ->whereIn('category_id', $categoryIds)
            ->get()
            ->keyBy('id');

        // Build children map
        $childrenMap = [];
        foreach ($folders as $folder) {
            if ($folder->parent_id) {
                $childrenMap[$folder->parent_id][] = $folder;
            }
        }

        // Auto-detect the route parameter name (e.g. 'categoryOrAlbumUid' or 'uid')
        $routeParamName = static::getRouteParameterName($module.'.show');

        // Recursive function to build nested structure
        $buildFolderTree = function ($folder) use (&$buildFolderTree, &$childrenMap, $module, $routeParamName): array {
            $item = [
                'uid' => $folder->uid,
                'name' => $folder->name,
                'href' => route($module.'.show', [$routeParamName => $folder->uid]),
                'isCategory' => false,
                'children' => [],
            ];

            if (isset($childrenMap[$folder->id])) {
                $sortedChildren = collect($childrenMap[$folder->id])
                    ->sortBy('name')
                    ->values();

                foreach ($sortedChildren as $child) {
                    $item['children'][] = $buildFolderTree($child);
                }
            }

            return $item;
        };

        $result = [];

        foreach ($allCategories as $category) {
            $categoryItem = [
                'uid' => $category->uid,
                'name' => $category->name,
                'href' => route($module.'.show', [$routeParamName => $category->uid]),
                'isCategory' => true,
                'children' => [],
            ];

            $rootFolders = $folders
                ->where('category_id', $category->id)
                ->whereNull('parent_id')
                ->sortBy('name')
                ->values();

            foreach ($rootFolders as $rootFolder) {
                $categoryItem['children'][] = $buildFolderTree($rootFolder);
            }

            $result[] = $categoryItem;
        }

        return $result;
    }

    // Helper to auto-detect the first route parameter name
    protected static function getRouteParameterName(string $routeName): string
    {
        $route = \Illuminate\Support\Facades\Route::getRoutes()->getByName($routeName);

        if ($route) {
            $paramNames = $route->parameterNames();
            if (! empty($paramNames)) {
                return $paramNames[0];   // Take the first (and usually only) parameter
            }
        }

        return 'uid'; // fallback
    }

    public static function getModuleItems(string $categoryOrFolderUid): array
    {
        $sortItems = function (array $items): array {
            usort($items, function ($a, $b) {
                if ($a['isFolder'] && ! $b['isFolder']) {
                    return -1;
                }
                if (! $a['isFolder'] && $b['isFolder']) {
                    return 1;
                }

                return strcmp($a['name'], $b['name']);
            });

            return $items;
        };

        $category = Category::where('uid', $categoryOrFolderUid)->orderBy('order')->first();

        if ($category) {
            $rootItems = File::query()
                ->select('uid', 'name', 'extension', 'mime_type', 'size', 'metadata', 'is_folder', 'updated_at')
                ->where('category_id', $category->id)
                ->whereNull('parent_id')
                ->get()
                ->map(function ($moduleItem) {
                    return FileHelper::formatModuleItem($moduleItem);
                })
                ->values()
                ->toArray();

            return $sortItems($rootItems);
        }

        $selectedFolder = File::query()
            ->select('id')
            ->where('uid', $categoryOrFolderUid)
            ->first();

        if (! $selectedFolder) {
            return [];
        }

        $children = File::query()
            ->select('uid', 'name', 'extension', 'mime_type', 'size', 'metadata', 'is_folder', 'updated_at')
            ->where('parent_id', $selectedFolder->id)
            ->get()
            ->map(function ($moduleItem) {
                return FileHelper::formatModuleItem($moduleItem);
            })
            ->values()
            ->toArray();

        return $sortItems($children);
    }
}

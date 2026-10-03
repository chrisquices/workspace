<?php

namespace App\Services;

use App\Helpers\DirectoryHelper;
use App\Helpers\FileHelper;
use App\Models\Category;
use App\Models\File;
use FilesystemIterator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;
use ZipStream\ZipStream;

class FileService
{
    public static function getFileByUid(string $uid): array
    {
        $row = File::where('uid', $uid)->firstOrFail();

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

    public static function checkIfFolderExists(string $categoryUid, ?string $parentFolderUid, string $folderName): array
    {
        try {
            $category = Category::where('uid', $categoryUid)->first();

            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $parentPath = '';

            if ($parentFolderUid) {
                $parentFolder = File::where('uid', $parentFolderUid)->where('is_folder', true)->first();
                $parentPath = $parentFolder ? $parentFolder->path : '';
            }

            $folderPath = $parentPath ? "$parentPath/$folderName" : $folderName;

            $existing = File::where('category_id', $category->id)
                ->where('path', $folderPath)
                ->where('is_folder', true)
                ->exists();

            if ($existing) {
                return ['success' => false, 'message' => 'Folder already exists'];
            }

            return ['success' => true, 'message' => 'Folder available'];
        } catch (Throwable $exception) {
            Log::channel('drive')->error('Folder existence check failed', [
                'method' => 'checkIfFolderExists()',
                'args' => compact('categoryUid', 'parentFolderUid', 'folderName'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to check if folder exists'];
        }
    }

    public static function storeFolder(string $categoryUid, string $name, ?string $parentFolderUid = null, ?array $metadata = null): array
    {
        try {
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
                $parentRecord = File::where('uid', $parentFolderUid)->where('is_folder', true)->first();
                if (! $parentRecord) {
                    return ['success' => false, 'message' => 'Invalid parent folder'];
                }
                $parentPath = $parentRecord->path;
            }

            $newPath = $parentPath ? "$parentPath/$name" : $name;
            $diskPath = "$category->module/$category->slug/$newPath";
            $disk = Storage::disk('data');

            if ($disk->exists($diskPath)) {
                return ['success' => false, 'message' => 'A folder with that name already exists on disk'];
            }

            if (File::where('category_id', $category->id)->where('path', $newPath)->exists()) {
                return ['success' => false, 'message' => 'A folder with that name already exists in the database'];
            }

            if (! $disk->makeDirectory($diskPath)) {
                return ['success' => false, 'message' => 'Failed to create folder on disk'];
            }

            try {
                File::create([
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
            } catch (Throwable $exception) {
                $disk->deleteDirectory($diskPath);
                Log::channel('drive')->error('Folder database record creation failed', [
                    'method' => 'storeFolder()',
                    'args' => compact('categoryUid', 'name', 'parentFolderUid', 'metadata'),
                    'exception' => $exception,
                ]);

                return ['success' => false, 'message' => 'Failed to create folder in database'];
            }
        } catch (Throwable $exception) {
            Log::channel('drive')->error('Folder store failed', [
                'method' => 'storeFolder()',
                'args' => compact('categoryUid', 'name', 'parentFolderUid', 'metadata'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to store folder'];
        }
    }

    public static function uploadFile(UploadedFile $file, string $categoryUid, ?string $targetFolderUid = null, ?array $metadata = null): array
    {
        $rollbackTasks = [];

        try {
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
                $parentRecord = File::where('uid', $targetFolderUid)->where('is_folder', true)->first();
                if (! $parentRecord) {
                    return ['success' => false, 'message' => 'Invalid target folder'];
                }
                $relativePath = $parentRecord->path;
                Log::info('[FileService] target folder resolved', [
                    'method' => 'uploadFile()',
                    'args' => compact('relativePath'),
                ]);
            }

            $disk = Storage::disk('data');

            // Compute the real final path accounting for subfolder levels
            $subfolderPath = $relativePath;
            foreach ($folderLevels as $level) {
                $subfolderPath = $subfolderPath ? "$subfolderPath/$level" : $level;
            }
            $realFinalRelativePath = $subfolderPath ? "$subfolderPath/$baseName" : $baseName;

            if ($disk->exists("$category->module/$category->slug/$realFinalRelativePath")) {
                return ['success' => false, 'message' => 'A file with that name already exists on disk'];
            }

            if (File::where('category_id', $category->id)->where('path', $realFinalRelativePath)->exists()) {
                return ['success' => false, 'message' => 'A file with that name already exists in the database'];
            }

            $currentRelativePath = $relativePath;

            // Create folder structure
            foreach ($folderLevels as $folderName) {
                $newRelativePath = $currentRelativePath ? "$currentRelativePath/$folderName" : $folderName;
                $folderDiskPath = "$category->module/$category->slug/$newRelativePath";

                if (! $disk->exists($folderDiskPath)) {
                    Log::info('[FileService] creating folder on disk', [
                        'method' => 'uploadFile()',
                        'args' => compact('folderDiskPath'),
                    ]);
                    $disk->makeDirectory($folderDiskPath);
                    $rollbackTasks[] = function () use ($disk, $folderDiskPath) {
                        $disk->deleteDirectory($folderDiskPath);
                    };
                }

                $folder = File::firstOrCreate(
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

                Log::info('[FileService] folder record created/found', [
                    'method' => 'uploadFile()',
                    'args' => ['folderUid' => $folder->uid, 'path' => $newRelativePath, 'wasRecentlyCreated' => $folder->wasRecentlyCreated],
                ]);

                if ($folder->wasRecentlyCreated) {
                    $folderUid = $folder->uid;
                    $rollbackTasks[] = function () use ($folderUid) {
                        File::where('uid', $folderUid)->forceDelete();
                    };
                }

                $parentRecord = $folder;
                $currentRelativePath = $newRelativePath;
            }

            // Write file
            $finalRelativePath = $currentRelativePath ? "$currentRelativePath/$baseName" : $baseName;
            $diskPath = "$category->module/$category->slug/$finalRelativePath";

            Log::info('[FileService] writing file', [
                'method' => 'uploadFile()',
                'args' => compact('diskPath'),
            ]);

            $disk->makeDirectory(dirname($diskPath));
            $disk->putFileAs(dirname($diskPath), $file, $baseName);

            $rollbackTasks[] = function () use ($disk, $diskPath) {
                $disk->delete($diskPath);
            };

            $uid = Str::uuid()->toString();
            $fullPath = $disk->path($diskPath);
            $mimeType = FileHelper::detectMime($fullPath);
            $thumbDiskPath = "thumbs/$uid";
            $thumbFullPath = $disk->path($thumbDiskPath);

            Log::info('[FileService] file written', [
                'method' => 'uploadFile()',
                'args' => compact('uid', 'mimeType', 'fullPath'),
            ]);

            if ($mimeType && str_starts_with($mimeType, 'image/')) {
                Log::info('[FileService] generating image thumbnail', ['method' => 'uploadFile()']);
                FileHelper::generateImageThumbnail(file_get_contents($fullPath), $thumbFullPath);
            } elseif ($mimeType && str_starts_with($mimeType, 'video/')) {
                Log::info('[FileService] generating video thumbnail', ['method' => 'uploadFile()']);
                FileHelper::generateVideoThumbnail($fullPath, $thumbFullPath);
            } elseif ($mimeType && str_starts_with($mimeType, 'audio/')) {
                Log::info('[FileService] generating audio thumbnail', ['method' => 'uploadFile()']);
                FileHelper::generateAudioThumbnail($fullPath, $thumbFullPath);
            } elseif ($mimeType && str_starts_with($mimeType, 'application/pdf')) {
                Log::info('[FileService] generating pdf thumbnail', ['method' => 'uploadFile()']);
                FileHelper::generatePDFThumbnail(file_get_contents($fullPath), $thumbFullPath);
            }

            $rollbackTasks[] = function () use ($disk, $thumbDiskPath) {
                $disk->delete($thumbDiskPath);
            };

            File::create([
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

            Log::info('[FileService] file record created', [
                'method' => 'uploadFile()',
                'args' => compact('uid', 'finalRelativePath'),
            ]);

            return ['success' => true, 'message' => 'File uploaded successfully', 'uid' => $uid];
        } catch (Throwable $exception) {
            Log::channel('drive')->error('File upload failed', [
                'method' => 'uploadFile()',
                'args' => compact('categoryUid', 'targetFolderUid', 'metadata'),
                'exception' => $exception,
            ]);

            foreach (array_reverse($rollbackTasks) as $task) {
                try {
                    $task();
                } catch (Throwable $rollbackException) {
                    Log::channel('drive')->error('File upload rollback task failed', [
                        'method' => 'uploadFile()',
                        'args' => compact('categoryUid', 'targetFolderUid', 'metadata'),
                        'exception' => $rollbackException,
                    ]);
                }
            }

            return ['success' => false, 'message' => 'File upload failed. Changes rolled back'];
        }
    }

    public static function streamFile(string $uid): Response
    {
        try {
            $entry = self::getFileByUid($uid);

            if ($entry['isFolder']) {
                return response()->json(['message' => 'Cannot stream a folder'], 400);
            }

            $row = File::where('uid', $uid)->firstOrFail();
            $category = Category::find($row->category_id);

            if (! $category) {
                return response()->json(['message' => 'Category not found'], 404);
            }

            $filePath = implode(DIRECTORY_SEPARATOR, [$category->module, $category->slug, $entry['path']]);

            return FileHelper::getFileStream($filePath, $entry['name'], $entry['mimeType'] ?? 'application/octet-stream');
        } catch (Throwable $exception) {
            Log::channel('drive')->error('File stream failed', [
                'method' => 'streamFile()',
                'args' => compact('uid'),
                'exception' => $exception,
            ]);

            return response()->json(['message' => 'File stream failed'], 500);
        }
    }

    public static function downloadFile(string $fileUid): Response
    {
        try {
            $file = File::where('uid', $fileUid)->first();
            if (! $file) {
                abort(404, 'File not found');
            }

            $category = Category::find($file->category_id);
            if (! $category) {
                abort(404, 'Category not found');
            }

            $fullPath = "$category->module/$category->slug/$file->path";

            if ($file->is_folder) {
                $folderDiskPath = DirectoryHelper::resolvePath($fullPath);
                $zipFileName = "$file->name.zip";

                Log::info('[FileService] Downloading folder', [
                    'method' => 'downloadFile()',
                    'args' => compact('fileUid', 'folderDiskPath', 'zipFileName'),
                ]);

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
                ])->deleteFileAfterSend();

                Log::info('[FileService] Folder download headers', [
                    'method' => 'downloadFile()',
                    'args' => ['headers' => $download->headers->all()],
                ]);

                return $download;
            }

            $fileDiskPath = DirectoryHelper::resolvePath($fullPath);
            $fileName = $file->extension ? "$file->name.$file->extension" : $file->name;

            Log::info('[FileService] Downloading file', [
                'method' => 'downloadFile()',
                'args' => compact('fileUid', 'fileDiskPath', 'fileName'),
            ]);

            return response()->download(
                $fileDiskPath,
                $fileName,
                [
                    'Content-Type' => $file->mime_type ?? 'application/octet-stream',
                    'Content-Disposition' => "attachment; filename=\"$fileName\"",
                ]
            );
        } catch (Throwable $exception) {
            if ($exception instanceof HttpException) {
                throw $exception;
            }

            Log::channel('drive')->error('File download failed', [
                'method' => 'downloadFile()',
                'args' => compact('fileUid'),
                'exception' => $exception,
            ]);

            return response()->json(['message' => 'File download failed'], 500);
        }
    }

    public static function renameFile(string $uid, string $newName): array
    {
        try {
            if (! trim($newName)) {
                return ['success' => false, 'message' => 'Name is required'];
            }

            $file = File::where('uid', $uid)->first();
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
                ? File::find($file->parent_id)?->path ?? ''
                : '';
            $finalName = ! $file->is_folder && $file->extension ? "$newName.$file->extension" : $newName;
            $newPath = $parentPath ? "$parentPath/$finalName" : $finalName;

            $oldDiskPath = "$category->module/$category->slug/$file->path";
            $newDiskPath = "$category->module/$category->slug/$newPath";

            if (File::where('category_id', $file->category_id)->where('path', $newPath)->exists()) {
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
            } catch (Throwable $exception) {
                $disk->move($newDiskPath, $oldDiskPath);
                Log::channel('drive')->error('File database rename failed', [
                    'method' => 'renameFile()',
                    'args' => compact('uid', 'newName'),
                    'exception' => $exception,
                ]);

                return ['success' => false, 'message' => 'Failed to rename file in database'];
            }

            return ['success' => true, 'message' => 'File renamed successfully'];
        } catch (Throwable $exception) {
            Log::channel('drive')->error('File rename failed', [
                'method' => 'renameFile()',
                'args' => compact('uid', 'newName'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to rename file'];
        }
    }

    public static function moveFile(string $uid, string $targetUid): array
    {
        try {
            $entry = File::where('uid', $uid)->first();
            if (! $entry) {
                return ['success' => false, 'message' => 'Entry not found'];
            }

            $sourceCategory = Category::find($entry->category_id);
            if (! $sourceCategory) {
                return ['success' => false, 'message' => 'Source category not found'];
            }

            // --- Resolve target --------------------------------------------------
            $targetFolder = File::where('uid', $targetUid)->where('is_folder', true)->first();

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
                ? "$entry->name.$entry->extension"
                : $entry->name;
            $newPath = $targetPath ? "$targetPath/$segment" : $segment;

            $oldDiskPath = "$sourceCategory->module/$sourceCategory->slug/$entry->path";
            $newDiskPath = "$targetCategory->module/$targetCategory->slug/$newPath";

            // --- Collision checks ------------------------------------------------
            if (File::where('category_id', $newCategoryId)->where('path', $newPath)->exists()) {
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
                            File::whereIn('id', $descendantIds)->update(['category_id' => $newCategoryId]);
                        }
                    }
                });
            } catch (Throwable $exception) {
                $disk->move($newDiskPath, $oldDiskPath);
                Log::channel('drive')->error('File database move failed', [
                    'method' => 'moveFile()',
                    'args' => compact('uid', 'targetUid'),
                    'exception' => $exception,
                ]);

                return ['success' => false, 'message' => 'Failed to move file in database'];
            }

            return ['success' => true, 'message' => 'File moved successfully'];
        } catch (Throwable $exception) {
            Log::channel('drive')->error('File move failed', [
                'method' => 'moveFile()',
                'args' => compact('uid', 'targetUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to move file'];
        }
    }

    public static function copyFile(string $uid, ?string $targetCategoryUid = null, ?string $targetFolderUid = null): array
    {
        $rollbackTasks = [];

        try {
            if (! $targetCategoryUid && ! $targetFolderUid) {
                return ['success' => false, 'message' => 'Either targetCategoryUid or targetFolderUid must be provided'];
            }

            $sourceEntry = File::where('uid', $uid)->first();
            if (! $sourceEntry) {
                return ['success' => false, 'message' => 'Entry not found'];
            }

            $sourceCategory = Category::find($sourceEntry->category_id);
            if (! $sourceCategory) {
                return ['success' => false, 'message' => 'Source category not found'];
            }

            $targetPath = $sourceEntry->path;
            $targetCategory = null;
            $newParentId = null;

            if ($targetFolderUid) {
                $targetFolder = File::where('uid', $targetFolderUid)->where('is_folder', true)->first();
                if (! $targetFolder) {
                    return ['success' => false, 'message' => 'Target folder not found'];
                }

                $targetCategory = Category::find($targetFolder->category_id);
                if (! $targetCategory) {
                    return ['success' => false, 'message' => 'Target category not found'];
                }

                $ext = $sourceEntry->extension ? ".$sourceEntry->extension" : '';
                $targetPath = "$targetFolder->path/$sourceEntry->name$ext";
                $newParentId = $targetFolder->id;
            } elseif ($targetCategoryUid) {
                $targetCategory = Category::where('uid', $targetCategoryUid)->first();
                if (! $targetCategory) {
                    return ['success' => false, 'message' => 'Target category not found'];
                }

                // Attempt to resolve the parent folder by path in the target category.
                if (str_contains($targetPath, '/')) {
                    $parentPath = implode('/', array_slice(explode('/', $targetPath), 0, -1));
                    $newParentId = File::where('category_id', $targetCategory->id)
                        ->where('path', $parentPath)
                        ->where('is_folder', true)
                        ->value('id');
                }
            }

            $disk = Storage::disk('data');
            $sourceRelativePath = "$sourceCategory->module/$sourceCategory->slug/$sourceEntry->path";
            $targetRelativePath = "$targetCategory->module/$targetCategory->slug/$targetPath";

            if ($disk->exists($targetRelativePath)) {
                return ['success' => false, 'message' => 'File already exists in target location'];
            }

            $disk->makeDirectory(dirname($targetRelativePath));
            $disk->copy($sourceRelativePath, $targetRelativePath);
            $rollbackTasks[] = function () use ($disk, $targetRelativePath) {
                $disk->delete($targetRelativePath);
            };

            $newUid = Str::uuid()->toString();
            $sourceThumbPath = "thumbs/$sourceEntry->uid";
            $targetThumbPath = "thumbs/$newUid";

            if ($disk->exists($sourceThumbPath)) {
                $disk->copy($sourceThumbPath, $targetThumbPath);
                $rollbackTasks[] = function () use ($disk, $targetThumbPath) {
                    $disk->delete($targetThumbPath);
                };
            }

            File::create([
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

            return ['success' => true, 'message' => 'File copied successfully', 'uid' => $newUid];
        } catch (Throwable $exception) {
            Log::channel('drive')->error('File copy failed', [
                'method' => 'copyFile()',
                'args' => compact('uid', 'targetCategoryUid', 'targetFolderUid'),
                'exception' => $exception,
            ]);

            foreach (array_reverse($rollbackTasks) as $task) {
                try {
                    $task();
                } catch (Throwable $rollbackException) {
                    Log::channel('drive')->error('File copy rollback task failed', [
                        'method' => 'copyFile()',
                        'args' => compact('uid', 'targetCategoryUid', 'targetFolderUid'),
                        'exception' => $rollbackException,
                    ]);
                }
            }

            return ['success' => false, 'message' => 'Failed to copy file'];
        }
    }

    public static function deleteFile(string $fileUid): array
    {
        try {
            $file = File::where('uid', $fileUid)->first();
            if (! $file) {
                return ['success' => false, 'message' => 'File not found'];
            }

            $category = Category::find($file->category_id);
            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $disk = Storage::disk('data');
            $diskPath = "$category->module/$category->slug/$file->path";

            if ($file->is_folder) {
                $descendantIds = self::collectDescendantIds($file->id);

                if (! empty($descendantIds)) {
                    File::whereIn('id', $descendantIds)->forceDelete();
                }

                $disk->deleteDirectory($diskPath);
            } else {
                $disk->delete($diskPath);

                if ($disk->exists("thumbs/$fileUid")) {
                    $disk->delete("thumbs/$fileUid");
                }
            }

            $file->forceDelete();

            return ['success' => true, 'message' => 'File deleted successfully'];
        } catch (Throwable $exception) {
            Log::channel('drive')->error('File delete failed', [
                'method' => 'deleteFile()',
                'args' => compact('fileUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to delete file'];
        }
    }

    // Thumbs
    public static function updateFileThumb(string $fileUid, UploadedFile $newThumbFile): array
    {
        try {
            if (! str_starts_with($newThumbFile->getMimeType(), 'image/')) {
                return ['success' => false, 'message' => 'Thumbnail must be an image file'];
            }

            $thumbsDir = DirectoryHelper::getSystemDirectories();
            $thumbPath = $thumbsDir['THUMBS_DIR'].DIRECTORY_SEPARATOR.$fileUid;

            FileHelper::generateImageThumbnail($newThumbFile->getRealPath(), $thumbPath);

            DB::table('files')
                ->where('uid', $fileUid)
                ->update([
                    'allow_thumb_regeneration' => false,
                    'updated_at' => now(),
                ]);

            return ['success' => true, 'message' => 'File thumbnail updated successfully'];
        } catch (Throwable $exception) {
            Log::channel('drive')->error('File thumbnail update failed', [
                'method' => 'updateFileThumb()',
                'args' => compact('fileUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to update file thumbnail'];
        }
    }

    public static function deleteFileThumb(string $fileUid): array
    {
        $file = self::getFileByUid($fileUid);

        if (! $file['isFolder']) {
            return ['success' => false, 'message' => 'Can only remove thumbnails from folders'];
        }

        try {
            $systemDirectories = DirectoryHelper::getSystemDirectories();
            $thumbPath = "{$systemDirectories['THUMBS_DIR']}/{$file['uid']}";

            if (! file_exists($thumbPath)) {
                return ['success' => false, 'message' => 'File thumbnail not found'];
            }

            unlink($thumbPath);

            return ['success' => true, 'message' => 'File thumbnail removed successfully'];
        } catch (Throwable $exception) {
            Log::channel('drive')->error('File thumbnail delete failed', [
                'method' => 'deleteFileThumb()',
                'args' => compact('fileUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to delete file thumbnail'];
        }
    }

    // Helpers
    private static function rebuildPaths(File $node): void
    {
        $segment = (! $node->is_folder && $node->extension)
            ? "$node->name.$node->extension"
            : $node->name;

        $parent = $node->parent_id ? File::find($node->parent_id) : null;
        $newPath = $parent ? "$parent->path/$segment" : $segment;

        if ($node->path !== $newPath) {
            $node->path = $newPath;
            $node->save();
        }

        File::query()
            ->where('parent_id', $node->id)
            ->get()
            ->each(fn (File $child) => self::rebuildPaths($child));
    }

    private static function collectDescendantIds(int $parentId): array
    {
        $ids = [];

        File::query()
            ->where('parent_id', $parentId)
            ->select('id')
            ->get()
            ->each(function (File $child) use (&$ids) {
                $ids[] = $child->id;
                $ids = array_merge($ids, self::collectDescendantIds($child->id));
            });

        return $ids;
    }
}

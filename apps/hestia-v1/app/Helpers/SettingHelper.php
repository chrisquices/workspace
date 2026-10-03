<?php

namespace App\Helpers;

use App\Models\Category;
use App\Models\File as FileRecord;
use App\Services\FileService;
use App\Support\DirectorySupport;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use Throwable;

class SettingHelper
{
    private static function walkDirectory(string $dir, string $relativeBase, int $categoryId, array &$entries): void
    {
        $dirEntries = @scandir($dir);

        if ($dirEntries === false) {
            Log::error("[SettingHelper] Failed to scandir: {$dir}");

            return;
        }

        foreach ($dirEntries as $name) {
            if ($name === '.' || $name === '..') {
                continue;
            }

            // TODO: Add system junk file filtering (e.g. .DS_Store, Thumbs.db) when available

            $fullDiskPath = $dir.'/'.$name;
            $relativePath = $relativeBase !== '' ? $relativeBase.'/'.$name : $name;

            if (is_dir($fullDiskPath)) {
                $entries[] = [
                    'categoryId' => $categoryId,
                    'relativePath' => $relativePath,
                    'diskPath' => $fullDiskPath,
                    'isFolder' => true,
                    'name' => $name,
                    'ext' => null,
                    'uid' => Str::uuid()->toString(),
                    'mime' => null,
                ];

                self::walkDirectory($fullDiskPath, $relativePath, $categoryId, $entries);
            } elseif (is_file($fullDiskPath)) {
                $lastDot = strrpos($name, '.');
                $ext = $lastDot !== false ? strtolower(substr($name, $lastDot + 1)) : null;
                $nameWithoutExt = ($ext !== null) ? substr($name, 0, -(strlen($ext) + 1)) : $name;

                $entries[] = [
                    'categoryId' => $categoryId,
                    'relativePath' => $relativePath,
                    'diskPath' => $fullDiskPath,
                    'isFolder' => false,
                    'name' => $nameWithoutExt,
                    'ext' => $ext,
                    'uid' => Str::uuid()->toString(),
                    'mime' => null,
                ];
            }
        }
    }

    private static function clearDirectory(string $dir): void
    {
        if (! is_dir($dir)) {
            return;
        }

        $items = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, RecursiveDirectoryIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );

        foreach ($items as $item) {
            if ($item->isDir()) {
                rmdir($item->getRealPath());
            } else {
                unlink($item->getRealPath());
            }
        }

        Log::info('[SettingHelper] Cleared directory: '.$dir);
    }

    public static function syncFilesFromDisk(): void
    {
        $systemDirectories = DirectorySupport::getSystemDirectories();
        $dataDir = $systemDirectories['DATA_DIR'];
        $thumbsDir = $systemDirectories['THUMBS_DIR'];

        try {
            // 1. Clear thumbnails for existing records by UID
            Log::info('[syncFilesFromDisk] Clearing existing thumbnails by UID...');
            $existingUids = DB::table('files')->select('uid')->pluck('uid');
            foreach ($existingUids as $uid) {
                $thumbPath = $thumbsDir.'/'.$uid;
                if (file_exists($thumbPath)) {
                    unlink($thumbPath);
                }
            }
            if (! is_dir($thumbsDir)) {
                mkdir($thumbsDir, 0755, true);
            }
            Log::info('[syncFilesFromDisk] Cleared '.$existingUids->count().' thumbnail(s)');

            // 2. Wipe the files table (hard delete, bypassing SoftDeletes)
            Log::info('[syncFilesFromDisk] Wiping files table...');
            DB::table('files')->delete();
            Log::info('[syncFilesFromDisk] Files table cleared');

            // 3. Load all categories; create any missing ones discovered on disk
            Log::info('[syncFilesFromDisk] Loading categories from DB and disk...');
            $allCategories = Category::all();

            if (! is_dir($dataDir)) {
                Log::warning('[syncFilesFromDisk] Data directory does not exist: '.$dataDir);
            } else {
                $moduleDirs = @scandir($dataDir);

                foreach ($moduleDirs ?: [] as $moduleName) {
                    if ($moduleName === '.' || $moduleName === '..') {
                        continue;
                    }

                    $modulePath = $dataDir.'/'.$moduleName;
                    if (! is_dir($modulePath)) {
                        continue;
                    }

                    $categoryDirs = @scandir($modulePath);

                    foreach ($categoryDirs ?: [] as $categorySlug) {
                        if ($categorySlug === '.' || $categorySlug === '..') {
                            continue;
                        }

                        if (! is_dir($modulePath.'/'.$categorySlug)) {
                            continue;
                        }

                        $existing = $allCategories->first(
                            fn ($c) => $c->module === $moduleName && $c->slug === $categorySlug
                        );

                        if (! $existing) {
                            Log::info("[syncFilesFromDisk] Creating missing category: {$moduleName}/{$categorySlug}");
                            Category::create([
                                'uid' => Str::uuid()->toString(),
                                'module' => $moduleName,
                                'name' => $categorySlug,
                                'slug' => $categorySlug,
                                'is_default' => false,
                            ]);
                        }
                    }
                }
            }

            $finalCategories = Category::all();
            Log::info('[syncFilesFromDisk] Total categories: '.$finalCategories->count());

            // 4. Collect all entries to process by walking each category directory
            Log::info('[syncFilesFromDisk] Walking category directories...');
            $entries = [];

            foreach ($finalCategories as $category) {
                $categoryDiskPath = $dataDir.'/'.$category->module.'/'.$category->slug;

                if (! is_dir($categoryDiskPath)) {
                    Log::warning("[syncFilesFromDisk] Category folder not found on disk, skipping: {$categoryDiskPath}");

                    continue;
                }

                Log::info("[syncFilesFromDisk] Walking: {$categoryDiskPath}");
                self::walkDirectory($categoryDiskPath, '', $category->id, $entries);
            }

            $total = count($entries);
            Log::info("[syncFilesFromDisk] Total entries collected: {$total}");

            // Filter system junk files
            $entries = array_values(array_filter($entries, function ($entry) {
                if ($entry['isFolder']) {
                    return true;
                }
                $size = isset($entry['diskPath']) ? (filesize($entry['diskPath']) ?: 0) : 0;

                return ! self::isSystemJunkFile($entry['name'], $size);
            }));

            $filtered = $total - count($entries);
            if ($filtered > 0) {
                Log::info("[syncFilesFromDisk] Filtered {$filtered} system junk file(s)");
            }

            $total = count($entries);
            Log::info("[syncFilesFromDisk] Entries after filtering: {$total}");

            // 5. Phase 1: Insert all file/folder records into DB
            Log::info('[syncFilesFromDisk] Phase 1: Syncing records to DB...');

            foreach ($entries as $i => $entry) {
                $num = $i + 1;

                try {
                    if ($entry['isFolder']) {
                        FileRecord::create([
                            'uid' => $entry['uid'],
                            'category_id' => $entry['categoryId'],
                            'path' => $entry['relativePath'],
                            'name' => $entry['name'],
                            'slug' => Str::slug($entry['name']),
                            'mime_type' => null,
                            'extension' => null,
                            'size' => 0,
                            'is_folder' => true,
                            'metadata' => null,
                        ]);

                        continue;
                    }

                    $fileSize = filesize($entry['diskPath']) ?: 0;
                    $mime = FileService::detectMime($entry['diskPath']);
                    $entries[$i]['mime'] = $mime;

                    $metadata = null;

                    FileRecord::create([
                        'uid' => $entry['uid'],
                        'category_id' => $entry['categoryId'],
                        'path' => $entry['relativePath'],
                        'name' => $entry['name'],
                        'slug' => Str::slug($entry['name']),
                        'mime_type' => $mime,
                        'extension' => $entry['ext'],
                        'size' => $fileSize,
                        'is_folder' => false,
                        'metadata' => $metadata,
                    ]);

                } catch (Throwable $err) {
                    Log::error("[syncFilesFromDisk] [{$num}/{$total}] ✗ FAILED: {$entry['relativePath']}", [
                        'error' => $err->getMessage(),
                    ]);
                }
            }

            Log::info('[syncFilesFromDisk] Phase 1 complete');

            // 5b. Phase 1b: Backfill parent_id using the path-based folder index.
            Log::info('[syncFilesFromDisk] Phase 1b: Backfilling parent_id...');

            $folderIndex = [];

            FileRecord::where('is_folder', true)
                ->select('id', 'category_id', 'path')
                ->orderBy('id')
                ->each(function ($row) use (&$folderIndex) {
                    $folderIndex[$row->category_id][$row->path] = $row->id;
                });

            FileRecord::select('id', 'category_id', 'path')
                ->orderBy('id')
                ->each(function ($row) use (&$folderIndex) {
                    if (! str_contains($row->path, '/')) {
                        return;
                    }

                    $parentPath = implode('/', array_slice(explode('/', $row->path), 0, -1));
                    $parentId = $folderIndex[$row->category_id][$parentPath] ?? null;

                    if ($parentId !== null) {
                        FileRecord::where('id', $row->id)->update(['parent_id' => $parentId]);
                    }
                });

            Log::info('[syncFilesFromDisk] Phase 1b complete');

            // 6. Phase 2: Generate thumbnails sequentially
            Log::info('[syncFilesFromDisk] Phase 2: Generating thumbnails...');

            $fileEntries = array_values(array_filter($entries, fn ($e) => ! $e['isFolder'] && $e['mime'] !== null));
            $thumbTotal = count($fileEntries);
            $completed = 0;

            Log::info("[syncFilesFromDisk] Thumbnails to generate: {$thumbTotal}");

            foreach ($fileEntries as $entry) {
                $mime = $entry['mime'];
                $thumbPath = $thumbsDir.'/'.$entry['uid'];

                try {
                    if (FileService::isImage($mime)) {
                        $imageData = file_get_contents($entry['diskPath']);
                        FileHelper::generateImageThumbnail($imageData, $thumbPath);
                    } elseif (FileService::isVideo($mime)) {
                        FileHelper::generateVideoThumbnail($entry['diskPath'], $thumbPath);
                    } elseif (FileService::isAudio($mime)) {
                        FileHelper::generateAudioThumbnail($entry['diskPath'], $thumbPath);
                    } elseif (FileService::isPdf($mime)) {
                        $pdfData = file_get_contents($entry['diskPath']);

                        FileHelper::generatePDFThumbnail($pdfData, $thumbPath);
                    }

                    $completed++;
                } catch (Throwable $err) {
                    Log::error("[syncFilesFromDisk] [thumb] ✗ FAILED: {$entry['relativePath']}", [
                        'error' => $err->getMessage(),
                    ]);
                }
            }

            Log::info("[syncFilesFromDisk] Phase 2 complete. Thumbnails generated: {$completed}/{$thumbTotal}");

            // 7. Done
            Log::info("[syncFilesFromDisk] All done. Synced {$total} entries, generated {$completed} thumbnails.");
        } catch (Throwable $err) {
            Log::error('[syncFilesFromDisk] SYSTEM ERROR: '.$err->getMessage(), [
                'trace' => $err->getTraceAsString(),
            ]);
        }
    }

    private static function isSystemJunkFile(string $name, int $size): bool
    {
        $lower = strtolower($name);

        if ($lower === '') {
            return true;
        }
        if ($lower === '.ds_store') {
            return true;
        }
        if ($lower === '.dsstore') {
            return true;
        }
        if ($lower === '.localized') {
            return true;
        }
        if (str_starts_with($name, '._')) {
            return true;
        }
        if ($name === "Icon\r" && $size === 0) {
            return true;
        }

        return false;
    }
}

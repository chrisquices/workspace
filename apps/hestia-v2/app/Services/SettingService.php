<?php

namespace App\Services;

use App\Helpers\DirectoryHelper;
use App\Helpers\FileHelper;
use App\Helpers\SettingHelper;
use App\Models\Category;
use App\Models\File;
use App\Models\Setting;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class SettingService
{
    public static function getSettingsByGroup(string $group): array
    {
        return Cache::rememberForever("settings.{$group}", function () use ($group) {
            return Setting::query()
                ->where('group', $group)
                ->get()
                ->mapWithKeys(fn ($setting) => [$setting->key => $setting->getCastedValue()])
                ->toArray();
        });
    }

    public static function updateSetting(string $group, string $key, mixed $value): array
    {
        try {
            $type = self::inferType($value);
            $serialized = self::serializeValue($value, $type);

            Setting::updateOrCreate(
                ['group' => $group, 'key' => $key],
                ['value' => $serialized, 'type' => $type],
            );

            Cache::forget("settings.{$group}");

            return ['success' => true, 'message' => 'Setting updated successfully'];
        } catch (Throwable $exception) {
            Log::channel('settings')->error('Settings update failed', [
                'method' => 'updateSetting()',
                'args' => compact('group', 'key', 'value'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to update setting'];
        }
    }

    private static function inferType(mixed $value): string
    {
        return match (true) {
            is_array($value) => 'array',
            is_bool($value) => 'boolean',
            is_int($value) => 'integer',
            is_float($value) => 'float',
            default => 'string',
        };
    }

    private static function serializeValue(mixed $value, string $type): ?string
    {
        if ($value === null) {
            return null;
        }

        return match ($type) {
            'array' => json_encode($value),
            'boolean' => $value ? '1' : '0',
            default => (string) $value,
        };
    }

    public static function syncFilesFromDisk(): void
    {
        $systemDirectories = DirectoryHelper::getSystemDirectories();
        $dataDir = $systemDirectories['DATA_DIR'];
        $thumbsDir = $systemDirectories['THUMBS_DIR'];

        try {
            // 1. Clear thumbnails for existing records by UID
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

            // 2. Wipe the "files" table (hard delete, bypassing SoftDeletes)
            DB::table('files')->delete();

            // 3. Load all categories; create any missing ones discovered on disk
            $allCategories = Category::all();

            if (is_dir($dataDir)) {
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

            // 4. Collect all entries to process by walking each category directory
            $entries = [];

            foreach ($finalCategories as $category) {
                $categoryDiskPath = $dataDir.'/'.$category->module.'/'.$category->slug;

                if (! is_dir($categoryDiskPath)) {
                    continue;
                }

                SettingHelper::walkDirectory($categoryDiskPath, '', $category->id, $entries);
            }

            // Filter system junk files
            $entries = array_values(array_filter($entries, function ($entry) {
                if ($entry['isFolder']) {
                    return true;
                }
                $size = isset($entry['diskPath']) ? (filesize($entry['diskPath']) ?: 0) : 0;

                return ! FileHelper::isSystemJunkFile($entry['name'], $size);
            }));

            $total = count($entries);

            // 5. Phase 1: Insert all file/folder records into DB
            foreach ($entries as $i => $entry) {
                $num = $i + 1;

                try {
                    if ($entry['isFolder']) {
                        File::create([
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
                    $mime = FileHelper::detectMime($entry['diskPath']);
                    $entries[$i]['mime'] = $mime;

                    File::create([
                        'uid' => $entry['uid'],
                        'category_id' => $entry['categoryId'],
                        'path' => $entry['relativePath'],
                        'name' => $entry['name'],
                        'slug' => Str::slug($entry['name']),
                        'mime_type' => $mime,
                        'extension' => $entry['ext'],
                        'size' => $fileSize,
                        'is_folder' => false,
                        'metadata' => null,
                    ]);

                } catch (Throwable $exception) {
                    Log::channel('settings')->error('File record insertion failed', [
                        'method' => 'syncFilesFromDisk()',
                        'args' => ['relativePath' => $entry['relativePath'], 'num' => $num, 'total' => $total],
                        'exception' => $exception,
                    ]);
                }
            }

            // 5b. Phase 1b: Backfill parent_id using the path-based folder index
            $folderIndex = [];

            File::where('is_folder', true)
                ->select('id', 'category_id', 'path')
                ->orderBy('id')
                ->each(function ($row) use (&$folderIndex) {
                    $folderIndex[$row->category_id][$row->path] = $row->id;
                });

            File::select('id', 'category_id', 'path')
                ->orderBy('id')
                ->each(function ($row) use (&$folderIndex) {
                    if (! str_contains($row->path, '/')) {
                        return;
                    }

                    $parentPath = implode('/', array_slice(explode('/', $row->path), 0, -1));
                    $parentId = $folderIndex[$row->category_id][$parentPath] ?? null;

                    if ($parentId !== null) {
                        File::where('id', $row->id)->update(['parent_id' => $parentId]);
                    }
                });

            // 6. Phase 2: Generate thumbnails sequentially
            $fileEntries = array_values(array_filter($entries, fn ($e) => ! $e['isFolder'] && $e['mime'] !== null));

            foreach ($fileEntries as $entry) {
                $mime = $entry['mime'];
                $thumbPath = $thumbsDir.'/'.$entry['uid'];

                try {
                    if (str_starts_with($mime, 'image/')) {
                        $imageData = file_get_contents($entry['diskPath']);
                        FileHelper::generateImageThumbnail($imageData, $thumbPath);
                    } elseif (str_starts_with($mime, 'video/')) {
                        FileHelper::generateVideoThumbnail($entry['diskPath'], $thumbPath);
                    } elseif (str_starts_with($mime, 'audio/')) {
                        FileHelper::generateAudioThumbnail($entry['diskPath'], $thumbPath);
                    } elseif (str_starts_with($mime, 'application/pdf')) {
                        $pdfData = file_get_contents($entry['diskPath']);
                        FileHelper::generatePDFThumbnail($pdfData, $thumbPath);
                    }
                } catch (Throwable $exception) {
                    Log::channel('settings')->error('Thumbnail generation failed', [
                        'method' => 'syncFilesFromDisk()',
                        'args' => ['relativePath' => $entry['relativePath']],
                        'exception' => $exception,
                    ]);
                }
            }
        } catch (Throwable $exception) {
            Log::channel('settings')->error('Sync files from disk failed', [
                'method' => 'syncFilesFromDisk()',
                'exception' => $exception,
            ]);
        }
    }
}

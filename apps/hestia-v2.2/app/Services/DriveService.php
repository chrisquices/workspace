<?php

namespace App\Services;

use App\Helpers\DriveHelper;
use App\Helpers\FileHelper;
use App\Models\Category;
use App\Models\File;

class DriveService
{
    public static function isValidFolderUid(string $folderUid): bool
    {
        return File::query()
            ->where('uid', $folderUid)
            ->where('is_folder', true)
            ->exists();
    }

    public static function getFolder(string $uid): ?array
    {
        $file = File::where('uid', $uid)->first();

        if (! $file) {
            return null;
        }

        return [
            'uid' => $file->uid,
            'name' => $file->name,
            'slug' => $file->slug,
            'extension' => $file->extension,
            'path' => $file->path,
            'mimeType' => $file->mime_type,
            'size' => $file->size,
            'metadata' => $file->metadata,
            'isFolder' => $file->is_folder,
            'updatedAt' => $file->updated_at,
            'thumbUrl' => FileHelper::getThumbUrl($file->uid),
        ];
    }

    public static function getDriveItems(string $categoryOrFolderUid): array
    {
        $category = Category::where('uid', $categoryOrFolderUid)->orderBy('order')->first();

        if ($category) {
            $rootItems = File::query()
                ->select('uid', 'name', 'extension', 'mime_type', 'size', 'metadata', 'is_folder', 'updated_at')
                ->where('category_id', $category->id)
                ->whereNull('parent_id')
                ->get()
                ->map(function ($moduleItem) {
                    return DriveHelper::formatDriveItem($moduleItem);
                })
                ->values()
                ->toArray();

            return FileHelper::sortItems($rootItems);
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
                return DriveHelper::formatDriveItem($moduleItem);
            })
            ->values()
            ->toArray();

        return FileHelper::sortItems($children);
    }
}

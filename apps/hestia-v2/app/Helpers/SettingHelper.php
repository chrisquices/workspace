<?php

namespace App\Helpers;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class SettingHelper
{
    public static function walkDirectory(string $dir, string $relativeBase, int $categoryId, array &$entries): void
    {
        $dirEntries = @scandir($dir);

        if ($dirEntries === false) {
            Log::error('[SettingHelper] Failed to scan directory', [
                'method' => 'walkDirectory()',
                'args' => compact('dir'),
            ]);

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
}

<?php

namespace App\Helpers;

class DirectoryHelper
{
    public static function getSystemDirectories(): array
    {
        $dataDir = config('hestia.dirs.data', storage_path('app/data'));
        $staticDir = public_path();

        $thumbsDir = $dataDir.'/thumbs';
        $driveDir = $dataDir.'/drive';
        $theaterDir = $dataDir.'/theater';
        $musicDir = $dataDir.'/music';
        $downloadsDir = config('hestia.dirs.downloads', $dataDir.'/downloads');
        $tmpDir = $dataDir.'/tmp';

        return [
            'DATA_DIR' => $dataDir,
            'STATIC_DIR' => $staticDir,
            'THUMBS_DIR' => $thumbsDir,
            'DRIVE_DIR' => $driveDir,
            'THEATER_DIR' => $theaterDir,
            'MUSIC_DIR' => $musicDir,
            'DIR_DOWNLOADS' => $downloadsDir,
            'TMP_DIR' => $tmpDir,
        ];
    }

    public static function resolvePath(string $relativePath): string
    {
        $dirs = self::getSystemDirectories();

        return $dirs['DATA_DIR'].'/'.ltrim($relativePath, '/');
    }

    public static function directoryExists(string $relativePath): bool
    {
        $full = self::resolvePath($relativePath);

        return is_dir($full);
    }

    public static function fileExists(string $relativePath): bool
    {
        $full = self::resolvePath($relativePath);

        return is_file($full);
    }

    public static function createDirectory(string $relativePath): string
    {
        $full = self::resolvePath($relativePath);

        if (! is_dir($full)) {
            mkdir($full, 0755, true);
        }

        return $full;
    }

    public static function deleteDirectory(string $relativePath): void
    {
        $full = self::resolvePath($relativePath);
        self::rmdirRecursive($full);
    }

    private static function rmdirRecursive(string $dir): void
    {
        if (! is_dir($dir)) {
            return;
        }

        $items = array_diff(scandir($dir), ['.', '..']);

        foreach ($items as $item) {
            $path = $dir.'/'.$item;
            is_dir($path) ? self::rmdirRecursive($path) : unlink($path);
        }

        rmdir($dir);
    }
}

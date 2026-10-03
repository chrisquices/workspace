<?php

namespace App\Support;

use Illuminate\Support\Facades\Log;

class DirectorySupport
{
    // -------------------------------------------------------------------------
    // System Directories
    // -------------------------------------------------------------------------

    public static function getSystemDirectories(): array
    {
        $dataDir = config('hestia.dirs.data', storage_path('app/data'));
        $staticDir = public_path();

        $thumbsDir = $dataDir.'/thumbs';
        $driveDir = $dataDir.'/drive';
        $galleryDir = $dataDir.'/gallery';
        $theaterDir = $dataDir.'/theater';
        $musicDir = $dataDir.'/music';
        $downloadsDir = config('hestia.dirs.downloads', $dataDir.'/downloads');
        $tmpDir = $dataDir.'/tmp';

        return [
            'DATA_DIR' => $dataDir,
            'STATIC_DIR' => $staticDir,
            'THUMBS_DIR' => $thumbsDir,
            'DRIVE_DIR' => $driveDir,
            'GALLERY_DIR' => $galleryDir,
            'THEATER_DIR' => $theaterDir,
            'MUSIC_DIR' => $musicDir,
            'DOWNLOADS_DIR' => $downloadsDir,
            'TMP_DIR' => $tmpDir,
        ];
    }

    public static function ensureSystemDirectoriesExist(): void
    {
        $dirs = self::getSystemDirectories();

        foreach ([
            $dirs['DATA_DIR'],
            $dirs['DRIVE_DIR'],
            $dirs['GALLERY_DIR'],
            $dirs['THEATER_DIR'],
            $dirs['MUSIC_DIR'],
            $dirs['DOWNLOADS_DIR'],
            $dirs['TMP_DIR'],
            $dirs['THUMBS_DIR'],
        ] as $dir) {
            if (! is_dir($dir)) {
                mkdir($dir, 0755, true);
            }
        }
    }

    // -------------------------------------------------------------------------
    // Path Helpers
    // -------------------------------------------------------------------------

    public static function resolveDirPath(string $relativePath): string
    {
        $dirs = self::getSystemDirectories();

        return $dirs['DATA_DIR'].'/'.ltrim($relativePath, '/');
    }

    public static function resolveFileDiskPath(string $relativePath): string
    {
        $dirs = self::getSystemDirectories();

        return $dirs['DATA_DIR'].'/'.ltrim($relativePath, '/');
    }

    // -------------------------------------------------------------------------
    // Existence Checks
    // -------------------------------------------------------------------------

    public static function directoryExists(string $relativePath): bool
    {
        $full = self::resolveFileDiskPath($relativePath);

        return is_dir($full);
    }

    public static function fileExists(string $relativePath): bool
    {
        $full = self::resolveFileDiskPath($relativePath);

        return is_file($full);
    }

    // -------------------------------------------------------------------------
    // Directory Operations
    // -------------------------------------------------------------------------

    public static function createDirectory(string $relativePath): string
    {
        $full = self::resolveFileDiskPath($relativePath);

        if (! is_dir($full)) {
            mkdir($full, 0755, true);
        }

        return $full;
    }

    public static function deleteDirectory(string $relativePath): void
    {
        $full = self::resolveFileDiskPath($relativePath);
        self::rmdirRecursive($full);
    }

    /**
     * Rename a directory and return a rollback closure.
     */
    public static function renameDirectory(string $oldRel, string $newRel): \Closure
    {
        $oldFull = self::resolveFileDiskPath($oldRel);
        $newFull = self::resolveFileDiskPath($newRel);

        if (self::directoryExists($newRel) || self::fileExists($newRel)) {
            throw new \RuntimeException('Target path already exists.');
        }

        if (! rename($oldFull, $newFull)) {
            throw new \RuntimeException('Failed to rename directory.');
        }

        return function () use ($oldFull, $newFull) {
            try {
                rename($newFull, $oldFull);
            } catch (\Throwable $e) {
                Log::error('ROLLBACK FAILED', ['error' => $e->getMessage()]);
            }
        };
    }

    /**
     * Rename a file and return a rollback closure.
     */
    public static function renameFile(string $oldRel, string $newRel): \Closure
    {
        $oldFull = self::resolveFileDiskPath($oldRel);
        $newFull = self::resolveFileDiskPath($newRel);

        if (self::fileExists($newRel) || self::directoryExists($newRel)) {
            throw new \RuntimeException('Target already exists.');
        }

        if (! rename($oldFull, $newFull)) {
            throw new \RuntimeException('Failed to rename file.');
        }

        return function () use ($oldFull, $newFull) {
            try {
                rename($newFull, $oldFull);
            } catch (\Throwable $e) {
                Log::error('ROLLBACK FAILED', ['error' => $e->getMessage()]);
            }
        };
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------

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

    public static function formatSize(int $bytes): string
    {
        if ($bytes >= 1073741824) {
            return round($bytes / 1073741824, 2).' GB';
        }
        if ($bytes >= 1048576) {
            return round($bytes / 1048576, 2).' MB';
        }
        if ($bytes >= 1024) {
            return round($bytes / 1024, 2).' KB';
        }

        return $bytes.' B';
    }
}

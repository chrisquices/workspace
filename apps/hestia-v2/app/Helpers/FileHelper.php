<?php

namespace App\Helpers;

use finfo;
use Illuminate\Support\Facades\Log;
use Intervention\Image\Drivers\Imagick\Driver;
use Intervention\Image\Encoders\WebpEncoder;
use Intervention\Image\ImageManager;
use Symfony\Component\HttpFoundation\Response;

class FileHelper
{
    public static function isSystemJunkFile(string $name, int $size): bool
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

    public static function detectMime(string $diskPath): ?string
    {
        if (! file_exists($diskPath)) {
            return null;
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($diskPath);

        return $mime ?: null;
    }

    public static function generateImageThumbnail(string $imageData, string $outputPath, int $size = 384): void
    {
        $dir = dirname($outputPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $manager = new ImageManager(new Driver);
        $image = $manager->decode($imageData)
            ->scaleDown($size, $size)
            ->encode(new WebpEncoder(quality: 75));

        file_put_contents($outputPath, $image);
    }

    public static function generateAudioThumbnail(string $audioPath, string $outputPath): void
    {
        $dir = dirname($outputPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $tempCover = $outputPath.'.tmp.jpg';

        $cmd = escapeshellarg(config('hestia.bins.ffmpeg'))
            .' -y -i '.escapeshellarg($audioPath)
            .' -an -vcodec copy '
            .escapeshellarg($tempCover);

        exec($cmd.' 2>/dev/null', $output, $exitCode);

        if ($exitCode !== 0 || ! file_exists($tempCover)) {
            Log::warning('[FileHelper] Failed to extract audio cover', [
                'method' => 'generateAudioThumbnail()',
                'args' => compact('audioPath'),
            ]);

            return;
        }

        $coverData = file_get_contents($tempCover);
        @unlink($tempCover);

        if ($coverData === false) {
            Log::warning('[FileHelper] Failed to read audio cover file', [
                'method' => 'generateAudioThumbnail()',
                'args' => compact('tempCover'),
            ]);

            return;
        }

        self::generateImageThumbnail($coverData, $outputPath);
    }

    public static function generateVideoThumbnail(string $videoPath, string $outputPath): void
    {
        $systemDirectories = DirectoryHelper::getSystemDirectories();
        $tmpDir = $systemDirectories['TMP_DIR'];

        $dir = dirname($outputPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        if (! is_dir($tmpDir)) {
            mkdir($tmpDir, 0755, true);
        }

        $filename = pathinfo($outputPath, PATHINFO_FILENAME);
        $tempPng = "$tmpDir/$filename.png";

        $ffmpegCmd = escapeshellarg(config('hestia.bins.ffmpeg'))
            .' -ss 00:00:03'
            .' -i '.escapeshellarg($videoPath)
            .' -frames:v 1'
            .' -vf scale=384:-1'
            .' -y '
            .escapeshellarg($tempPng);

        exec($ffmpegCmd.' 2>/dev/null', $output, $exitCode);

        if ($exitCode !== 0 || ! file_exists($tempPng)) {
            Log::error('[FileHelper] Failed to generate video thumbnail', [
                'method' => 'generateVideoThumbnail()',
                'args' => compact('videoPath'),
            ]);

            return;
        }

        $pngData = file_get_contents($tempPng);
        @unlink($tempPng);

        if ($pngData === false) {
            Log::error('[FileHelper] Failed to read video thumbnail PNG', [
                'method' => 'generateVideoThumbnail()',
                'args' => compact('tempPng'),
            ]);

            return;
        }

        self::generateImageThumbnail($pngData, $outputPath);
    }

    public static function generatePDFThumbnail(string $pdfData, string $outputPath): void
    {
        $systemDirectories = DirectoryHelper::getSystemDirectories();
        $tmpDir = $systemDirectories['TMP_DIR'];

        if (! is_dir($tmpDir)) {
            mkdir($tmpDir, 0755, true);
        }

        $filename = pathinfo($outputPath, PATHINFO_FILENAME);
        $tempPdfPath = "$tmpDir/$filename.pdf";
        $tempPngPath = "$tmpDir/$filename.png";

        file_put_contents($tempPdfPath, $pdfData);

        $cmd = escapeshellarg(config('hestia.bins.soffice'))
            .' --headless --convert-to png '
            .escapeshellarg($tempPdfPath)
            .' --outdir '
            .escapeshellarg($tmpDir);

        exec($cmd.' 2>/dev/null', $output, $exitCode);

        if ($exitCode !== 0 || ! file_exists($tempPngPath)) {
            @unlink($tempPdfPath);
            Log::warning('[FileHelper] PDF thumbnail generation failed', [
                'method' => 'generatePDFThumbnail()',
                'args' => compact('tempPdfPath'),
            ]);

            return;
        }

        $pngData = file_get_contents($tempPngPath);

        @unlink($tempPdfPath);
        @unlink($tempPngPath);

        if ($pngData === false) {
            Log::warning('[FileHelper] Failed to read PDF thumbnail PNG', [
                'method' => 'generatePDFThumbnail()',
                'args' => compact('tempPngPath'),
            ]);

            return;
        }

        self::generateImageThumbnail($pngData, $outputPath, 768);
    }

    public static function sortItems(array $items): array
    {
        usort($items, function ($a, $b) {
            $aIsFolder = $a['isFolder'] ?? false;
            $bIsFolder = $b['isFolder'] ?? false;

            if ($aIsFolder && ! $bIsFolder) {
                return -1;
            }
            if (! $aIsFolder && $bIsFolder) {
                return 1;
            }

            $aName = $a['name'] ?? $a['title'] ?? '';
            $bName = $b['name'] ?? $b['title'] ?? '';

            return strcmp($aName, $bName);
        });

        return $items;
    }

    public static function getFileStream(string $relativePath, string $filename, string $mimeType): Response
    {
        $filePath = DirectoryHelper::resolvePath($relativePath);

        if (! file_exists($filePath)) {
            return response()->json(['message' => 'File missing on disk'], 404);
        }

        if (! is_file($filePath)) {
            return response()->json(['message' => 'Not a valid file'], 400);
        }

        $fileSize = filesize($filePath);
        $handle = fopen($filePath, 'rb');

        if ($handle === false) {
            Log::error('[FileHelper] Failed to open file for streaming', [
                'method' => 'getFileStream()',
                'args' => compact('filePath'),
            ]);

            return response()->json(['message' => 'Failed reading file'], 500);
        }

        return response()->stream(function () use ($handle) {
            while (! feof($handle)) {
                echo fread($handle, 8192);
                flush();
            }
            fclose($handle);
        }, 200, [
            'Content-Type' => $mimeType ?: 'application/octet-stream',
            'Content-Length' => $fileSize,
            'Accept-Ranges' => 'bytes',
            'Content-Disposition' => "inline; filename*=UTF-8''".rawurlencode($filename),
        ]);
    }

    public static function getThumbPath(string $uid): ?string
    {
        $systemDirectories = DirectoryHelper::getSystemDirectories();
        $thumbPath = "{$systemDirectories['THUMBS_DIR']}/$uid";

        return file_exists($thumbPath) ? $thumbPath : null;
    }

    public static function getThumbUrl(string $uid): ?string
    {
        $systemDirectories = DirectoryHelper::getSystemDirectories();
        $thumbPath = "{$systemDirectories['THUMBS_DIR']}/$uid";

        return file_exists($thumbPath) ? "/thumbs/$uid" : null;
    }
}

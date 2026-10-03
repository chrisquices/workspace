<?php

namespace App\Helpers;

use App\Support\DirectorySupport;
use Illuminate\Support\Facades\Log;
use Intervention\Image\Encoders\WebpEncoder;

class FileHelper
{
    public static function formatSize(?int $bytes): string
    {
        if ($bytes === null) {
            return '';
        }

        if ($bytes < 1024) {
            return $bytes.' B';
        }

        if ($bytes < 1024 * 1024) {
            return number_format($bytes / 1024, 1).' KB';
        }

        if ($bytes < 1024 * 1024 * 1024) {
            return number_format($bytes / 1024 / 1024, 1).' MB';
        }

        return number_format($bytes / 1024 / 1024 / 1024, 1).' GB';
    }

    public static function generateImageThumbnail(string $imageData, string $outputPath, int $size = 384): void
    {
        $dir = dirname($outputPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $image = \Intervention\Image\ImageManager::imagick()
            ->read($imageData)
            ->scaleDown($size, $size)
            ->encode(new WebpEncoder(quality: 75));

        Log::info("[FileHelper] Generated image thumbnail: {$outputPath}-----");
        file_put_contents($outputPath, $image);
    }

    public static function generateAudioThumbnail(string $audioPath, string $outputPath): void
    {
        $dir = dirname($outputPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $tempCover = $outputPath.'.tmp.jpg';

        $coverData = null;

        try {
            shell_exec(escapeshellarg(config('hestia.bins.ffmpeg')).' -y -i '.escapeshellarg($audioPath).' -an -vcodec copy '.escapeshellarg($tempCover).' 2>/dev/null');

            if (file_exists($tempCover)) {
                $coverData = file_get_contents($tempCover);
                @unlink($tempCover);
            }
        } catch (\Throwable $err) {
            Log::warning('[FileHelper] Failed to extract audio cover: '.$err->getMessage());
        }

        if ($coverData) {
            self::generateImageThumbnail($coverData, $outputPath);
        }
    }

    public static function generateVideoThumbnail(string $videoPath, string $outputPath): void
    {
        $systemDirectories = DirectorySupport::getSystemDirectories();
        $tmpDir = $systemDirectories['TMP_DIR'];

        $dir = dirname($outputPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        try {
            $durationCmd = escapeshellarg(config('hestia.bins.ffprobe'))." -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 \"{$videoPath}\"";
            exec($durationCmd, $durationOutput);
            $duration = (float) trim(implode('', $durationOutput));
            $timestamp = $duration * 0.1;

            if (! is_dir($tmpDir)) {
                mkdir($tmpDir, 0755, true);
            }

            $filename = pathinfo($outputPath, PATHINFO_FILENAME);
            $tempPng = "{$tmpDir}/{$filename}.png";

            $ffmpegCmd = escapeshellarg(config('hestia.bins.ffmpeg'))." -ss {$timestamp} -i \"{$videoPath}\" -frames:v 1 \"{$tempPng}\"";
            Log::info($ffmpegCmd);
            exec($ffmpegCmd);

            $pngData = file_get_contents($tempPng);
            self::generateImageThumbnail($pngData, $outputPath);

            @unlink($tempPng);
        } catch (\Throwable $err) {
            Log::error('[FileHelper] Failed to generate video thumbnail: '.$err->getMessage());
            throw $err;
        }
    }

    public static function generatePDFThumbnail(string $pdfData, string $outputPath): void
    {
        $systemDirectories = DirectorySupport::getSystemDirectories();
        $tmpDir = $systemDirectories['TMP_DIR'];

        if (! is_dir($tmpDir)) {
            mkdir($tmpDir, 0755, true);
        }

        $filename = pathinfo($outputPath, PATHINFO_FILENAME);
        $tempPdfPath = "{$tmpDir}/{$filename}.pdf";
        $tempPngPath = "{$tmpDir}/{$filename}.png";

        file_put_contents($tempPdfPath, $pdfData);

        shell_exec("/opt/homebrew/bin/soffice --headless --convert-to png \"{$tempPdfPath}\" --outdir \"{$tmpDir}\"");

        $pngData = file_get_contents($tempPngPath);
        self::generateImageThumbnail($pngData, $outputPath, 768);

        @unlink($tempPdfPath);
        @unlink($tempPngPath);
    }

    public static function convertFileToPDF(string $file): string
    {
        $tmpPath = storage_path('tmp');
        $filename = basename($file);
        $tempFile = "{$tmpPath}/{$filename}";

        shell_exec("/opt/homebrew/bin/soffice --headless --convert-to pdf \"{$tempFile}\" --outdir \"{$tmpPath}\"");

        $filenameWithoutExt = preg_replace('/\.[^.]+$/', '.pdf', $filename);

        return "{$tmpPath}/{$filenameWithoutExt}";
    }

    public static function getThumbPath(string $uid): ?string
    {
        $systemDirectories = DirectorySupport::getSystemDirectories();
        $thumbPath = "{$systemDirectories['THUMBS_DIR']}/{$uid}";

        return file_exists($thumbPath) ? $thumbPath : null;
    }

    public static function getThumbUrl(string $uid): ?string
    {
        $systemDirectories = DirectorySupport::getSystemDirectories();

        $thumbPath = "{$systemDirectories['THUMBS_DIR']}/{$uid}";

        return file_exists($thumbPath) ? "/thumbs/{$uid}" : '/img/transparent.avif';
    }

    public static function formatModuleItem($moduleItem)
    {
        $uid = $moduleItem->uid;
        $name = $moduleItem->name;
        $extension = $moduleItem->extension;
        $extensionFormatted = $extension ? strtoupper($extension) : null;
        $mimeType = $moduleItem->mime_type;
        $size = $moduleItem->size;
        $sizeFormatted = FileHelper::formatSize($size);
        $thumbUrl = FileHelper::getThumbUrl($uid);
        $metadata = $moduleItem->metadata;
        $isFolder = $moduleItem->is_folder;
        $updatedAt = $moduleItem->updated_at;
        $updatedAtFormatted = $updatedAt?->toDateTimeString();

        return [
            'uid' => $uid,
            'name' => $name,
            'extension' => $extension,
            'extensionFormatted' => $extensionFormatted,
            'mimeType' => $mimeType,
            'size' => $size,
            'sizeFormatted' => $sizeFormatted,
            'thumbUrl' => $thumbUrl,
            'metadata' => $metadata,
            'isFolder' => $isFolder,
            'updatedAt' => $updatedAt,
            'updatedAtFormatted' => $updatedAtFormatted,
        ];
    }
}

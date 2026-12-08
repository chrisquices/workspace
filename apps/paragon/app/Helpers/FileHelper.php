<?php

namespace App\Helpers;

use Illuminate\Support\Facades\File as Filesystem;
use Illuminate\Support\Facades\Process;
use Imagick;
use RuntimeException;

class FileHelper
{

    /** @return array{width: int, height: int} */
    public static function readImageDimensions(string $path): array
    {
        $image = new Imagick;

        try {
            $image->pingImage($path.'[0]');
            $width = $image->getImageWidth();
            $height = $image->getImageHeight();

            if (in_array($image->getImageOrientation(), [Imagick::ORIENTATION_LEFTTOP, Imagick::ORIENTATION_RIGHTTOP, Imagick::ORIENTATION_RIGHTBOTTOM, Imagick::ORIENTATION_LEFTBOTTOM], true)) {
                [$width, $height] = [$height, $width];
            }

            return [
                'width' => $width,
                'height' => $height,
            ];
        } finally {
            $image->clear();
        }
    }

    /** @return list<array{value: string, width: int, height: int}> */
    public static function imageResolutions(?int $width, ?int $height): array
    {
        if (! $width || ! $height) {
            return [];
        }

        $sourceTier = intdiv(max($width, $height), 1000);
        $resolutions = [];

        foreach ([
            4 => 4096,
            3 => 3072,
            2 => 2048,
            1 => 1024,
        ] as $tier => $size) {
            if ($tier < $sourceTier) {
                $resolutions[] = [
                    'value' => $tier.'k',
                    ...self::resizeDimensions($width, $height, $size),
                ];
            }
        }

        return $resolutions;
    }

    public static function generateImageVariation(string $path, int $size, string $format): string
    {
        $image = new Imagick;
        $diskLimit = Imagick::getResourceLimit(Imagick::RESOURCETYPE_DISK);
        $diskLimit = $diskLimit >= PHP_INT_MAX ? PHP_INT_MAX : (int) $diskLimit;

        try {

            // Fail instead of spilling the variation's pixel cache to disk.
            Imagick::setResourceLimit(Imagick::RESOURCETYPE_DISK, 0);
            $image->readImage($path.'[0]');
            $image->autoOrient();

            if ($image->getImageWidth() > $size || $image->getImageHeight() > $size) {
                $dimensions = self::resizeDimensions($image->getImageWidth(), $image->getImageHeight(), $size);
                $image->thumbnailImage($dimensions['width'], $dimensions['height']);
            }

            $image->transformImageColorspace(Imagick::COLORSPACE_SRGB);

            if (in_array($format, ['jpg', 'jpeg'], true)) {
                $image->setImageBackgroundColor('white');
                $image->setImageAlphaChannel(Imagick::ALPHACHANNEL_REMOVE);
            }

            $image->stripImage();
            $image->setImagePage(0, 0, 0, 0);
            $image->setImageDepth(8);
            $image->setImageFormat($format);

            return $image->getImageBlob();
        } finally {
            $image->clear();
            Imagick::setResourceLimit(Imagick::RESOURCETYPE_DISK, $diskLimit);
        }
    }

    public static function generateImageThumbnail(string $path): string
    {
        $image = new Imagick;

        try {
            $image->readImage($path.'[0]');

            return self::encodeThumbnail($image);
        } finally {
            $image->clear();
        }
    }

    public static function generateVideoThumbnail(string $path): string
    {
        $result = Process::timeout(45)->run([config('media.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-nostdin', '-threads', '1', '-filter_threads', '1', '-i', $path, '-map', '0:v:0', '-frames:v', '1', '-an', '-vf', "scale=w='min(384,iw)':h='min(384,ih)':force_original_aspect_ratio=decrease", '-c:v', 'png', '-threads', '1', '-f', 'image2pipe', 'pipe:1'])->throw();
        $thumbnail = $result->output();

        if ($thumbnail === '') {
            throw new RuntimeException('Unable to extract a thumbnail frame.');
        }

        $image = new Imagick;

        try {
            $image->readImageBlob($thumbnail);

            return self::encodeThumbnail($image);
        } finally {
            $image->clear();
        }
    }

    public static function generateAudioThumbnail(string $path): ?string
    {
        $result = Process::timeout(10)->run([config('media.ffprobe'), '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=index', '-of', 'csv=p=0', $path])->throw();

        if (trim($result->output()) === '') {
            return null;
        }

        return self::generateVideoThumbnail($path);
    }

    public static function readMediaDuration(string $path, string $stream = 'v:0'): float
    {
        $result = Process::timeout(5)->run([config('media.ffprobe'), '-v', 'error', '-select_streams', $stream, '-show_entries', 'stream=duration:format=duration', '-of', 'json', $path])->throw();

        return self::durationFromProbe(json_decode($result->output(), true, flags: JSON_THROW_ON_ERROR));
    }

    /** @return array{duration: float, artist: string|null} */
    public static function readAudioMetadata(string $path): array
    {
        $result = Process::timeout(5)->run([config('media.ffprobe'), '-v', 'error', '-protocol_whitelist', 'file', '-select_streams', 'a:0', '-show_entries', 'stream=duration:format=duration:stream_tags=artist,album_artist:format_tags=artist,album_artist', '-of', 'json', $path])->throw();
        $metadata = json_decode($result->output(), true, flags: JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
        $duration = self::durationFromProbe($metadata);
        $formatTags = array_change_key_case($metadata['format']['tags'] ?? []);
        $streamTags = array_change_key_case($metadata['streams'][0]['tags'] ?? []);

        foreach ([$formatTags['artist'] ?? null, $streamTags['artist'] ?? null, $formatTags['album_artist'] ?? null, $streamTags['album_artist'] ?? null] as $artist) {
            if (is_string($artist) && trim($artist) !== '') {
                $artist = mb_substr(trim($artist), 0, 255);

                return [
                    'duration' => $duration,
                    'artist' => $artist,
                ];
            }
        }

        $artist = null;

        return [
            'duration' => $duration,
            'artist' => $artist,
        ];
    }

    /** @param array<string, mixed> $metadata */
    private static function durationFromProbe(array $metadata): float
    {
        $duration = $metadata['streams'][0]['duration'] ?? null;

        if (! is_numeric($duration)) {
            $duration = $metadata['format']['duration'] ?? null;
        }

        if (! is_numeric($duration) || (float) $duration <= 0) {
            throw new RuntimeException('Unable to determine the media duration.');
        }

        return (float) $duration;
    }

    /** @return array{width: int, height: int}|null */
    public static function readVideoDimensions(string $path): ?array
    {
        $result = Process::timeout(5)->run([config('media.ffprobe'), '-v', 'error', '-select_streams', 'V:0', '-show_entries', 'stream=width,height:stream_side_data=rotation', '-of', 'json', $path])->throw();
        $metadata = json_decode($result->output(), true, flags: JSON_THROW_ON_ERROR);
        $stream = $metadata['streams'][0] ?? [];
        $width = $stream['width'] ?? null;
        $height = $stream['height'] ?? null;

        if (! is_int($width) || ! is_int($height) || $width <= 0 || $height <= 0) {
            return null;
        }

        $rotation = $stream['side_data_list'][0]['rotation'] ?? null;
        if (is_int($rotation) && abs($rotation % 180) === 90) {
            [$width, $height] = [$height, $width];
        }

        return [
            'width' => $width,
            'height' => $height,
        ];
    }

    public static function generateAnimatedVideoThumbnail(string $path, ?float $duration = null): string
    {
        $duration ??= self::readMediaDuration($path);
        $starts = $duration * 0.25 >= 1.5 ? [0, $duration * 0.25, $duration * 0.5, $duration * 0.75] : [0];
        $segmentDuration = count($starts) === 4 ? 1.5 : 6;
        $directory = sys_get_temp_dir().'/esbelle-thumbnail-'.bin2hex(random_bytes(16));

        if (! Filesystem::makeDirectory($directory, 0700)) {
            throw new RuntimeException('Unable to create the thumbnail temporary directory.');
        }

        $animation = new Imagick;

        try {
            $command = [config('media.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-nostdin', '-filter_complex_threads', '1'];
            $filters = [];
            $streams = [];

            foreach ($starts as $index => $start) {
                $command = [...$command, '-threads', '1', '-ss', (string) $start, '-t', (string) $segmentDuration, '-i', $path];
                $filters[] = "[{$index}:v:0]setpts=PTS-STARTPTS,fps=16:round=up,scale=w='min(384,iw)':h='min(384,ih)':force_original_aspect_ratio=decrease[v{$index}]";
                $streams[] = "[v{$index}]";
            }

            $filters[] = implode('', $streams).'concat=n='.count($starts).':v=1:a=0[out]';

            Process::timeout(10)->run([...$command, '-filter_complex', implode(';', $filters), '-map', '[out]', '-t', '6', '-frames:v', '96', '-an', '-c:v', 'png', '-threads', '1', $directory.'/%02d.png'])->throw();

            foreach (Filesystem::glob($directory.'/*.png') as $index => $framePath) {
                $frame = new Imagick($framePath);

                try {
                    $frame->stripImage();
                    $frame->setImageFormat('webp');
                    $frame->setImageCompressionQuality(75);
                    $frame->setImageTicksPerSecond(1000);
                    $frame->setImageDelay(62 + $index % 2);
                    $animation->addImage($frame);
                } finally {
                    $frame->clear();
                }
            }

            if ($animation->getNumberImages() === 0) {
                throw new RuntimeException('Unable to extract animated thumbnail frames.');
            }

            $animation->setFirstIterator();
            $animation->setImageIterations(0);

            return $animation->getImagesBlob();
        } finally {
            $animation->clear();
            Filesystem::deleteDirectory($directory);
        }
    }

    public static function formatDuration(float $seconds): string
    {
        $seconds = max(0, (int) floor($seconds));
        $hours = intdiv($seconds, 3600);
        $minutes = intdiv($seconds % 3600, 60);
        $seconds %= 60;

        return $hours > 0
            ? sprintf('%d:%02d:%02d', $hours, $minutes, $seconds)
            : sprintf('%02d:%02d', $minutes, $seconds);
    }

    public static function formatSize(int $bytes): string
    {
        $units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB'];
        $size = $bytes;
        $unit = 0;

        while ($size >= 1000 && $unit < count($units) - 1) {
            $size /= 1000;
            $unit++;
        }

        return number_format($size, 1, '.', '').' '.$units[$unit];
    }

    private static function encodeThumbnail(Imagick $image): string
    {
        $image->autoOrient();

        if ($image->getImageWidth() > 384 || $image->getImageHeight() > 384) {
            $image->thumbnailImage(384, 384, true);
        }

        $image->stripImage();
        $image->setImageFormat('webp');
        $image->setImageCompressionQuality(75);

        return $image->getImageBlob();
    }

    /** @return array{width: int, height: int} */
    private static function resizeDimensions(int $width, int $height, int $size): array
    {
        $scale = min(1, $size / max($width, $height));

        $width = max(1, (int) round($width * $scale));
        $height = max(1, (int) round($height * $scale));

        return [
            'width' => $width,
            'height' => $height,
        ];
    }
}

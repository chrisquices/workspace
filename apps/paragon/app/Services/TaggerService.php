<?php

namespace App\Services;

use App\Helpers\FileHelper;
use Illuminate\Support\Facades\File as Filesystem;
use Illuminate\Support\Facades\Process;
use Imagick;
use RuntimeException;

class TaggerService
{

    /** @return list<mixed> */
    public static function suggestForImage(string $path): array
    {
        return self::runTagger($path);
    }

    /** @return list<mixed> */
    public static function suggestForVideo(string $path, ?float $duration = null): array
    {
        if ($duration === null || $duration <= 0) {
            $duration = FileHelper::readMediaDuration($path, 'V:0');
        }

        $durationRatio = max(5.0, $duration) / 5.0;
        $frameCount = min(24, (int) round(5 + 3 * log($durationRatio, 2)));
        $sheetCount = min(4, 1 + (int) ceil(log($durationRatio, 6)));
        $directory = sys_get_temp_dir().'/paragon-video-tags-'.bin2hex(random_bytes(16));

        if (! Filesystem::makeDirectory($directory, 0700)) {
            throw new RuntimeException('Could not create the video tagging temporary folder.');
        }

        try {
            $suggestions = [];
            $frames = self::sampleFrames($path, $duration, $frameCount, $directory.'/individual');

            foreach ($frames as $frame) {
                array_push($suggestions, ...self::runTagger($frame, '--wd-and-clip'));
            }

            $sheetFrames = self::sampleFrames($path, $duration, 3 * $sheetCount, $directory.'/pixai');

            foreach (array_chunk($sheetFrames, 3) as $index => $group) {
                $sheet = self::composeSheet($group, $directory.'/sheet-'.$index.'.png');
                array_push($suggestions, ...self::runTagger($sheet, '--pixai'));
            }

            return $suggestions;
        } finally {
            Filesystem::deleteDirectory($directory);
        }
    }

    /** @return list<string> */
    private static function sampleFrames(string $path, float $duration, int $count, string $prefix): array
    {
        $frames = [];
        $interval = $duration / $count;

        for ($index = 0; $index < $count; $index++) {
            $frames += self::extractFrame($path, ($index + 0.5) * $interval, $prefix.'-'.$index.'-');
        }

        if (count($frames) < $count) {
            $frames += self::extractFrame($path, 0.0, $prefix.'-first-');
        }

        if ($frames === []) {
            throw new RuntimeException('Could not extract video frames for tagging.');
        }

        ksort($frames, SORT_NUMERIC);

        return array_values($frames);
    }

    /** @return array<int, string> */
    private static function extractFrame(string $path, float $timestamp, string $prefix): array
    {
        $position = sprintf('%.9F', $timestamp);
        $scale = "scale=w='min(1008,iw)':h='min(1008,ih)':force_original_aspect_ratio=decrease:reset_sar=1";
        Process::timeout(15)->run([config('media.ffmpeg'), '-nostdin', '-v', 'error', '-copyts', '-start_at_zero', '-ss', $position, '-protocol_whitelist', 'file', '-i', $path, '-map', '0:V:0', '-frames:v', '1', '-vf', $scale, '-fps_mode', 'passthrough', '-enc_time_base', 'demux', '-frame_pts', '1', $prefix.'%d.png'])->throw();
        $extracted = Filesystem::glob($prefix.'*.png');
        $frame = $extracted[0] ?? null;

        if ($frame === null) {
            return [];
        }

        $pts = (int) substr(basename($frame, '.png'), strlen(basename($prefix)));

        return [
            $pts => $frame,
        ];
    }

    /** @param non-empty-list<string> $frames */
    private static function composeSheet(array $frames, string $destination): string
    {
        $count = count($frames);

        if ($count === 1) {
            return $frames[0];
        }

        $width = 504;
        $height = 504;

        if ($count === 2) {
            $dimensions = getimagesize($frames[0]);

            if ($dimensions !== false && $dimensions[0] >= $dimensions[1]) {
                $width = 1008;
            } else {
                $height = 1008;
            }
        }

        $columns = intdiv(1008, $width);
        $sheet = new Imagick;

        try {
            $sheet->newImage(1008, 1008, 'black', 'png');

            foreach ($frames as $index => $path) {
                $frame = new Imagick($path);

                try {
                    $frame->thumbnailImage($width, $height, true);
                    $row = intdiv($index, $columns);
                    $left = $index === 2 ? 252 : ($index % $columns) * $width;
                    $x = $left + intdiv($width - $frame->getImageWidth(), 2);
                    $y = $row * $height + intdiv($height - $frame->getImageHeight(), 2);
                    $sheet->compositeImage($frame, Imagick::COMPOSITE_OVER, $x, $y);
                } finally {
                    $frame->clear();
                }
            }

            if (! $sheet->writeImage($destination)) {
                throw new RuntimeException('Could not write the video tagging sheet.');
            }

            return $destination;
        } finally {
            $sheet->clear();
        }
    }

    /** @return list<mixed> */
    private static function runTagger(string $path, ?string $modelSelection = null): array
    {
        $command = [config('media.tagger'), storage_path('app/private/models'), $path];

        if ($modelSelection !== null) {
            $command[] = $modelSelection;
        }

        $result = Process::timeout(40)->run($command)->throw();
        $suggestions = json_decode($result->output(), true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($suggestions) || ! array_is_list($suggestions)) {
            throw new RuntimeException('The tagging program returned an invalid result.');
        }

        return $suggestions;
    }
}

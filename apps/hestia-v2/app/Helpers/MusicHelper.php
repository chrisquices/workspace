<?php

namespace App\Helpers;

use App\Models\File;
use Illuminate\Support\Facades\Log;

class MusicHelper
{
    public static function extractMetadata(string $fileUid): array
    {
        $empty = [
            'title' => null,
            'artist' => null,
            'album' => null,
            'year' => null,
            'trackNumber' => null,
            'genre' => null,
            'comment' => null,
            'duration' => null,
            'albumArt' => null,
        ];

        $file = File::query()
            ->select('uid', 'path', 'category_id')
            ->where('uid', $fileUid)
            ->first();

        if (! $file) {
            Log::warning('[MusicHelper] File record not found', [
                'method' => 'extractMetadata()',
                'args' => compact('fileUid'),
            ]);

            return $empty;
        }

        $category = $file->category;

        if (! $category) {
            Log::warning('[MusicHelper] Category not found for file', [
                'method' => 'extractMetadata()',
                'args' => compact('fileUid'),
            ]);

            return $empty;
        }

        $systemDirectories = DirectoryHelper::getSystemDirectories();
        $dataDir = $systemDirectories['DATA_DIR'];
        $filePath = $dataDir.'/'.$category->module.'/'.$category->slug.'/'.$file->path;

        if (! file_exists($filePath)) {
            Log::warning('[MusicHelper] File does not exist on disk', [
                'method' => 'extractMetadata()',
                'args' => compact('filePath'),
            ]);

            return $empty;
        }

        $cmd = escapeshellarg(config('hestia.bins.ffprobe'))
            .' -v quiet -print_format json -show_format '
            .escapeshellarg($filePath);

        exec($cmd, $outputLines, $exitCode);
        $output = implode("\n", $outputLines);

        if ($exitCode !== 0 || ! $output) {
            Log::warning('[MusicHelper] ffprobe returned no output', [
                'method' => 'extractMetadata()',
                'args' => compact('filePath'),
            ]);

            return $empty;
        }

        $data = json_decode($output, true);
        $tags = array_change_key_case($data['format']['tags'] ?? []);
        $format = $data['format'] ?? [];

        $title = $tags['title'] ?? null;
        $artist = $tags['artist'] ?? null;
        $album = $tags['album'] ?? null;
        $year = $tags['date'] ?? ($tags['year'] ?? null);
        $trackNumber = $tags['track'] ?? null;
        $genre = $tags['genre'] ?? null;
        $comment = $tags['comment'] ?? ($tags['description'] ?? null);
        $duration = isset($format['duration']) ? (float) $format['duration'] : null;

        $albumArt = null;
        $tempCover = $filePath.'.tmp_cover.jpg';

        $coverCmd = escapeshellarg(config('hestia.bins.ffmpeg'))
            .' -y -i '.escapeshellarg($filePath)
            .' -an -vcodec copy '
            .escapeshellarg($tempCover);

        exec($coverCmd.' 2>/dev/null', $coverOutput, $coverExitCode);

        if ($coverExitCode === 0 && file_exists($tempCover) && filesize($tempCover) > 0) {
            $albumArt = [
                'data' => file_get_contents($tempCover),
                'mime' => 'image/jpeg',
            ];
            @unlink($tempCover);
        }

        return [
            'title' => $title,
            'artist' => $artist,
            'album' => $album,
            'year' => $year,
            'trackNumber' => $trackNumber,
            'genre' => $genre,
            'comment' => $comment,
            'duration' => $duration,
            'albumArt' => $albumArt,
        ];
    }

    public static function formatMusicItem(File $musicItem): array
    {
        $metadata = is_array($musicItem->metadata) ? $musicItem->metadata : [];

        $uid = $musicItem->uid;
        $title = $metadata['title'] ?? 'Unknown';
        $artist = $metadata['artist'] ?? 'Unknown';
        $duration = $metadata['duration'] ?? null;
        $durationFormatted = self::formatDuration($duration ?? 0);
        $thumbUrl = FileHelper::getThumbUrl($uid);

        return [
            'uid' => $uid,
            'title' => $title,
            'artist' => $artist,
            'duration' => $duration,
            'durationFormatted' => $durationFormatted,
            'thumbUrl' => $thumbUrl,
            'metadata' => $metadata,
        ];
    }

    public static function formatDuration(float $seconds): string
    {
        $total = (int) $seconds;
        $h = intdiv($total, 3600);
        $m = intdiv($total % 3600, 60);
        $s = $total % 60;

        if ($h > 0) {
            return sprintf('%d:%02d:%02d', $h, $m, $s);
        }

        return sprintf('%d:%02d', $m, $s);
    }
}

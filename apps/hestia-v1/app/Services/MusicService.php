<?php

namespace App\Services;

use App\Helpers\FileHelper;
use App\Models\File;
use App\Models\Preference;
use App\Support\DirectorySupport;
use Illuminate\Support\Facades\Log;
use Throwable;

class MusicService
{
    public static function getMusicPreferences(): ?array
    {
        $user = auth()->user();

        $row = Preference::query()
            ->select(
                'music_default_volume',
                'music_default_repeat',
                'music_default_shuffle',
                'music_default_speed',
                'music_last_playing_song_uid',
            )
            ->where('user_id', $user->id)
            ->firstOrFail();

        return [
            'musicDefaultVolume' => $row->music_default_volume,
            'musicDefaultRepeat' => $row->music_default_repeat,
            'musicDefaultShuffle' => $row->music_default_shuffle,
            'musicDefaultSpeed' => $row->music_default_speed,
            'musicLastPlayingSongUid' => $row->music_last_playing_song_uid,
        ];
    }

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

        try {
            $file = File::query()
                ->select('uid', 'path', 'category_id')
                ->where('uid', $fileUid)
                ->first();

            if (! $file) {
                Log::warning('[MusicService] File record not found: '.$fileUid);

                return $empty;
            }

            $category = $file->category;

            if (! $category) {
                Log::warning('[MusicService] Category not found for: '.$fileUid);

                return $empty;
            }

            $systemDirectories = DirectorySupport::getSystemDirectories();
            $dataDir = $systemDirectories['DATA_DIR'];
            $filePath = $dataDir.'/'.$category->module.'/'.$category->slug.'/'.$file->path;

            if (! file_exists($filePath)) {
                Log::warning('[MusicService] File does not exist: '.$filePath);

                return $empty;
            }

            $cmd = escapeshellarg(config('hestia.bins.ffprobe')).' -v quiet -print_format json -show_format '.escapeshellarg($filePath);
            $output = shell_exec($cmd);

            if (! $output) {
                Log::warning('[MusicService] ffprobe returned no output for: '.$filePath);

                return $empty;
            }

            $data = json_decode($output, true);
            $tags = array_change_key_case($data['format']['tags'] ?? [], CASE_LOWER);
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

            shell_exec(escapeshellarg(config('hestia.bins.ffmpeg')).' -y -i '.escapeshellarg($filePath).' -an -vcodec copy '.escapeshellarg($tempCover).' 2>/dev/null');

            if (file_exists($tempCover) && filesize($tempCover) > 0) {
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
        } catch (Throwable $e) {
            Log::warning('[MusicService] Failed to extract metadata: '.$e->getMessage());

            return $empty;
        }
    }

    public static function updateMetadata(string $uid, ?string $title = null, ?string $artist = null, ?string $album = null, ?string $year = null, ?string $trackNumber = null, ?string $genre = null, ?string $comment = null, ?string $duration = null, mixed $albumArt = null): array
    {
        try {
            $song = File::query()
                ->select('id', 'uid', 'path', 'metadata', 'category_id')
                ->where('uid', $uid)
                ->first();

            if (! $song) {
                return ['success' => false, 'message' => 'Song not found'];
            }

            $category = $song->category;

            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $systemDirectories = DirectorySupport::getSystemDirectories();
            $dataDir = $systemDirectories['DATA_DIR'];
            $filePath = $dataDir.'/'.$category->module.'/'.$category->slug.'/'.$song->path;

            if (! file_exists($filePath)) {
                return ['success' => false, 'message' => 'Audio file not found on disk'];
            }

            // Write ID3 tags to file via ffmpeg
            $tempPath = $filePath.'.tmp.mp3';
            $tempCover = null;

            $cmd = escapeshellarg(config('hestia.bins.ffmpeg')).' -y -i '.escapeshellarg($filePath);

            if ($albumArt !== null) {
                $tempCover = $filePath.'.tmp_cover.jpg';
                $imageData = is_string($albumArt) ? $albumArt : file_get_contents($albumArt);
                file_put_contents($tempCover, $imageData);
                $cmd .= ' -i '.escapeshellarg($tempCover);
            }

            $cmd .= ' -map_metadata -1';

            if ($title !== null) {
                $cmd .= ' -metadata title='.escapeshellarg($title);
            }
            if ($artist !== null) {
                $cmd .= ' -metadata artist='.escapeshellarg($artist);
            }
            if ($album !== null) {
                $cmd .= ' -metadata album='.escapeshellarg($album);
            }
            if ($year !== null) {
                $cmd .= ' -metadata date='.escapeshellarg($year);
            }
            if ($trackNumber !== null) {
                $cmd .= ' -metadata track='.escapeshellarg($trackNumber);
            }
            if ($genre !== null) {
                $cmd .= ' -metadata genre='.escapeshellarg($genre);
            }
            if ($comment !== null) {
                $cmd .= ' -metadata comment='.escapeshellarg($comment);
            }

            if ($albumArt !== null) {
                $cmd .= ' -map 0:a -map 1 -metadata:s:v title="Cover" -metadata:s:v comment="Cover (front)"';
            } else {
                $cmd .= ' -map 0';
            }

            $cmd .= ' -codec copy '.escapeshellarg($tempPath);

            exec($cmd.' 2>&1', $output, $exitCode);

            if ($tempCover !== null) {
                @unlink($tempCover);
            }

            if ($exitCode !== 0) {
                Log::error('[MusicService] ffmpeg tag write failed', ['output' => implode("\n", $output)]);

                return ['success' => false, 'message' => 'Failed to write tags to file'];
            }

            rename($tempPath, $filePath);

            // Build metadata object for database
            $metadata = is_array($song->metadata) ? $song->metadata : [];

            if ($title !== null) {
                $metadata['title'] = $title;
            }
            if ($artist !== null) {
                $metadata['artist'] = $artist;
            }
            if ($album !== null) {
                $metadata['album'] = $album;
            }
            if ($genre !== null) {
                $metadata['genre'] = $genre;
            }
            if ($comment !== null) {
                $metadata['comment'] = $comment;
            }
            if ($duration !== null) {
                $metadata['duration'] = (float) $duration;
            }

            if ($year !== null) {
                $yearNum = (int) $year;
                if ($yearNum > 0) {
                    $metadata['year'] = $yearNum;
                }
            }

            if ($trackNumber !== null) {
                $trackNum = (int) $trackNumber;
                if ($trackNum > 0) {
                    $metadata['trackNumber'] = $trackNum;
                }
            }

            // Handle album art thumbnail generation
            if ($albumArt !== null) {
                $systemDirectories = DirectorySupport::getSystemDirectories();
                $thumbsDir = $systemDirectories['THUMBS_DIR'];
                $thumbPath = $thumbsDir."/{$uid}";

                $imageData = is_string($albumArt) ? $albumArt : file_get_contents($albumArt);
                FileHelper::generateImageThumbnail($imageData, $thumbPath);
            }

            $song->update(['metadata' => $metadata]);

            return ['success' => true, 'message' => 'Metadata updated successfully'];
        } catch (Throwable $e) {
            Log::error('[MusicService] updateMetadata error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to update metadata'];
        }
    }
}

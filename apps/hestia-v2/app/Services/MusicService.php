<?php

namespace App\Services;

use App\Helpers\DirectoryHelper;
use App\Helpers\FileHelper;
use App\Helpers\MusicHelper;
use App\Models\Category;
use App\Models\File;
use Illuminate\Support\Facades\Log;
use Throwable;

class MusicService
{
    public static function getMusicItems(string $categoryUid): array
    {
        $category = Category::where('uid', $categoryUid)->orderBy('order')->firstOrFail();

        $rootItems = File::query()
            ->select('uid', 'name', 'extension', 'mime_type', 'size', 'metadata', 'is_folder', 'updated_at')
            ->where('category_id', $category->id)
            ->whereNull('parent_id')
            ->get()
            ->map(function ($musicItem) {
                return MusicHelper::formatMusicItem($musicItem);
            })
            ->values()
            ->toArray();

        return FileHelper::sortItems($rootItems);
    }

    public static function getMusicSettings(): array
    {
        $settings = SettingService::getSettingsByGroup('music');

        return [
            'defaultVolume' => $settings['default_volume'] ?? 100,
            'defaultRepeat' => $settings['default_repeat'] ?? 'all',
            'defaultShuffle' => $settings['default_shuffle'] ?? false,
            'defaultSpeed' => $settings['default_speed'] ?? 1.0,
            'lastPlayingSongUid' => $settings['last_playing_song_uid'] ?? null,
        ];
    }

    public static function updateMetadata(string $musicItemUid, ?string $title = null, ?string $artist = null, ?string $album = null, ?string $year = null, ?string $trackNumber = null, ?string $genre = null, ?string $comment = null, ?string $duration = null, mixed $albumArt = null): array
    {
        try {
            $song = File::query()
                ->select('id', 'uid', 'path', 'metadata', 'category_id')
                ->where('uid', $musicItemUid)
                ->first();

            if (! $song) {
                return ['success' => false, 'message' => 'Song not found'];
            }

            $category = $song->category;

            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $systemDirectories = DirectoryHelper::getSystemDirectories();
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
                Log::channel('music')->error('ffmpeg tag write failed', [
                    'method' => 'updateMetadata()',
                    'args' => compact('musicItemUid', 'title', 'artist', 'album', 'year', 'trackNumber', 'genre', 'comment', 'duration', 'albumArt'),
                    'output' => implode("\n", $output),
                ]);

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
                $systemDirectories = DirectoryHelper::getSystemDirectories();
                $thumbsDir = $systemDirectories['THUMBS_DIR'];
                $thumbPath = $thumbsDir."/$musicItemUid";

                $imageData = is_string($albumArt) ? $albumArt : file_get_contents($albumArt);
                FileHelper::generateImageThumbnail($imageData, $thumbPath);
            }

            $song->update(['metadata' => $metadata]);

            return ['success' => true, 'message' => 'Metadata updated successfully'];
        } catch (Throwable $exception) {
            Log::channel('music')->error('Metadata update failed', [
                'method' => 'updateMetadata()',
                'args' => compact('musicItemUid', 'title', 'artist', 'album', 'year', 'trackNumber', 'genre', 'comment', 'duration', 'albumArt'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to update metadata'];
        }
    }
}

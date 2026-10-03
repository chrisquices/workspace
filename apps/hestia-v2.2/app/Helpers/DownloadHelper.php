<?php

namespace App\Helpers;

use App\Events\DownloadProgressUpdated;
use App\Models\Download;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Symfony\Component\Process\Process;

class DownloadHelper
{
    private const array GENERAL_SOURCES = [
        ['patterns' => ['youtube.com', 'youtu.be'], 'source' => 'youtube', 'tool' => 'yt-dlp'],
        ['patterns' => ['facebook.com'], 'source' => 'facebook', 'tool' => 'yt-dlp'],
        ['patterns' => ['bandcamp.com'], 'source' => 'bandcamp', 'tool' => 'yt-dlp'],
        ['patterns' => ['xvideos.com'], 'source' => 'xvideos', 'tool' => 'yt-dlp'],
        ['patterns' => ['redtube.com'], 'source' => 'redtube', 'tool' => 'yt-dlp'],

        ['patterns' => ['instagram.com'], 'source' => 'instagram', 'tool' => 'gallery-dl'],
        ['patterns' => ['twitter.com', 'x.com'], 'source' => 'twitter/x', 'tool' => 'gallery-dl'],
        ['patterns' => ['redgifs.com'], 'source' => 'redgifs', 'tool' => 'gallery-dl'],
        ['patterns' => ['bunkr'], 'source' => 'bunkr', 'tool' => 'gallery-dl'],
        ['patterns' => ['tiktok.com'], 'source' => 'tiktok', 'tool' => 'gallery-dl'],
        ['patterns' => ['x.com'], 'source' => 'x', 'tool' => 'gallery-dl'],
    ];

    private const array REAL_DEBRID_SOURCES = [
        ['patterns' => ['1fichier.com'], 'source' => '1fichier'],
        ['patterns' => ['4shared.com'], 'source' => '4shared'],
        ['patterns' => ['brupload.net'], 'source' => 'brupload'],
        ['patterns' => ['clicknupload.'], 'source' => 'clicknupload'],
        ['patterns' => ['dailymotion.com'], 'source' => 'dailymotion'],
        ['patterns' => ['dailyuploads.net'], 'source' => 'dailyuploads'],
        ['patterns' => ['ddl.to', 'ddownload.com'], 'source' => 'ddownload'],
        ['patterns' => ['dropbox.com'], 'source' => 'dropbox'],
        ['patterns' => ['filefactory.com'], 'source' => 'filefactory'],
        ['patterns' => ['filespace.com'], 'source' => 'filespace'],
        ['patterns' => ['filestore.to'], 'source' => 'filestore'],
        ['patterns' => ['gigapeta.com'], 'source' => 'gigapeta'],
        ['patterns' => ['drive.google.com'], 'source' => 'google-drive'],
        ['patterns' => ['hexupload.net', 'hexload.com'], 'source' => 'hexupload'],
        ['patterns' => ['hitfile.net'], 'source' => 'hitfile'],
        ['patterns' => ['icloud.com'], 'source' => 'icloud'],
        ['patterns' => ['isra.cloud'], 'source' => 'isra'],
        ['patterns' => ['katfile.com'], 'source' => 'katfile'],
        ['patterns' => ['mediafire.com'], 'source' => 'mediafire'],
        ['patterns' => ['mega.nz', 'mega.io'], 'source' => 'mega'],
        ['patterns' => ['prefiles.com'], 'source' => 'prefiles'],
        ['patterns' => ['rapidgator.net'], 'source' => 'rapidgator'],
        ['patterns' => ['redtube.com'], 'source' => 'redtube'],
        ['patterns' => ['scribd.com'], 'source' => 'scribd'],
        ['patterns' => ['send.cm', 'send.now'], 'source' => 'send'],
        ['patterns' => ['sendspace.com'], 'source' => 'sendspace'],
        ['patterns' => ['turbobit.net'], 'source' => 'turbobit'],
        ['patterns' => ['uploady.io'], 'source' => 'uploady'],
        ['patterns' => ['vimeo.com'], 'source' => 'vimeo'],
        ['patterns' => ['voe.sx'], 'source' => 'voe'],
        ['patterns' => ['worldbytez.com'], 'source' => 'worldbytez'],
        ['patterns' => ['youporn.com'], 'source' => 'youporn'],
    ];

    private const array TORRENT_SOURCES = ['magnet:'];

    private static function processEnv(): array
    {
        return [
            'PYTHONUNBUFFERED' => '1',
            'HOME' => $_SERVER['HOME'] ?? posix_getpwuid(posix_getuid())['dir'] ?? '/tmp',
            'PATH' => getenv('PATH') ?: '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin',
        ];
    }

    public static function isSupportedUrl(string $categoryUid, string $url): bool
    {
        return match ($categoryUid) {
            'general' => (function () use ($url): bool {
                foreach (self::GENERAL_SOURCES as $entry) {
                    foreach ($entry['patterns'] as $pattern) {
                        if (str_contains($url, $pattern)) {
                            return true;
                        }
                    }
                }

                return false;
            })(),

            'torrents' => (function () use ($url): bool {
                foreach (self::TORRENT_SOURCES as $pattern) {
                    if (str_starts_with($url, $pattern)) {
                        return true;
                    }
                }

                return false;
            })(),

            'real-debrid' => (function () use ($url): bool {
                foreach (self::REAL_DEBRID_SOURCES as $entry) {
                    foreach ($entry['patterns'] as $pattern) {
                        if (str_contains($url, $pattern)) {
                            return true;
                        }
                    }
                }

                return false;
            })(),

            default => false,
        };
    }

    public static function sanitizeUrl(string $url): string
    {
        $source = self::getSourceFromUrl($url);

        if ($source === 'youtube') {
            if (! str_contains($url, 'youtube.com/watch') && ! str_contains($url, 'youtu.be/')) {
                return $url;
            }

            $parsed = parse_url($url);
            parse_str($parsed['query'] ?? '', $params);

            if (! isset($params['v'])) {
                return $url;
            }

            return 'https://www.youtube.com/watch?v='.$params['v'];
        }

        return $url;
    }

    public static function getSourceFromUrl(string $url): string
    {
        if (str_starts_with($url, 'magnet:')) {
            return 'magnet';
        }

        foreach (self::GENERAL_SOURCES as $entry) {
            foreach ($entry['patterns'] as $pattern) {
                if (str_contains($url, $pattern)) {
                    return $entry['source'];
                }
            }
        }

        return 'unknown';
    }

    public static function getToolFromSource(string $source): string
    {
        foreach (self::GENERAL_SOURCES as $entry) {
            if ($entry['source'] === $source) {
                return $entry['tool'];
            }
        }

        return 'unknown';
    }

    public static function downloadWithYtDlp(string $uid, string $url, ?string $variant = 'default'): string
    {
        $downloadsDir = config('hestia.dirs.downloads');

        $command = [config('hestia.bins.yt_dlp'), '--newline', '--progress', '--trim-filenames', '200'];

        if ($variant === 'mp3') {
            array_push($command, '-x', '--audio-format', 'mp3');
        }

        if ($variant === 'mp4') {
            array_push($command, '--remux-video', 'mp4');
        }

        array_push($command, '-P', $downloadsDir, '--print', 'after_move:filepath', $url);

        $process = new Process($command);
        $process->setTimeout(null);
        $process->setEnv(self::processEnv());

        $lastBroadcastAt = 0.0;
        $stdoutLines = [];

        $process->run(function (string $type, string $buffer) use ($uid, &$lastBroadcastAt, &$stdoutLines): void {
            foreach (explode("\n", $buffer) as $line) {
                $line = trim($line);

                if ($line === '') {
                    continue;
                }

                if ($type === Process::OUT) {
                    $stdoutLines[] = $line;
                }

                // yt-dlp may output [download] progress to either stdout or stderr depending on version
                if (preg_match('/\[download]\s+([\d.]+)%/', $line, $matches)) {
                    $now = microtime(true);

                    if ($now - $lastBroadcastAt >= 1.0) {
                        DownloadProgressUpdated::dispatch($uid, (float) $matches[1]);
                        $lastBroadcastAt = $now;
                    }
                }
            }
        });

        $stdout = implode("\n", $stdoutLines);

        if (! $process->isSuccessful()) {
            throw new RuntimeException("yt-dlp failed (exit {$process->getExitCode()}): $stdout");
        }

        $filename = basename(trim(end($stdoutLines) ?: ''));

        Download::where('uid', $uid)->update(['filename' => $filename]);

        return $filename;
    }

    public static function downloadWithGalleryDl(string $uid, string $url): string
    {
        $downloadsDir = config('hestia.dirs.downloads');

        $command = [
            config('hestia.bins.gallery_dl'),
            '--cookies-from-browser', config('hestia.browser'),
            '-o', 'base-directory='.$downloadsDir,
            '--exec-after', 'echo {_directory}',
            $url,
        ];

        $process = new Process($command);
        $process->setTimeout(null);
        $process->setEnv(self::processEnv());

        $lastBroadcastAt = 0.0;
        $stdoutLines = [];

        $process->run(function (string $type, string $buffer) use ($uid, &$lastBroadcastAt, &$stdoutLines): void {
            foreach (explode("\n", $buffer) as $line) {
                $line = trim($line);

                if ($line === '') {
                    continue;
                }

                if ($type === Process::OUT) {
                    $stdoutLines[] = $line;
                }

                // gallery-dl --progress outputs tqdm-style lines to stderr: "42%|████| 42/100 [...]"
                if ($type === Process::ERR && preg_match('/^\s*(\d+)%\|/', $line, $matches)) {
                    $now = microtime(true);

                    if ($now - $lastBroadcastAt >= 1.0) {
                        DownloadProgressUpdated::dispatch($uid, (float) $matches[1]);
                        $lastBroadcastAt = $now;
                    }
                }
            }
        });

        $stdout = implode("\n", $stdoutLines);

        if (! $process->isSuccessful()) {
            throw new RuntimeException("gallery-dl failed (exit {$process->getExitCode()}): $stdout");
        }

        // The last non-empty line is the directory path echoed via --exec-after
        $lines = array_filter(array_map('trim', explode("\n", $stdout)));
        $directoryPath = end($lines);
        $filename = basename((string) $directoryPath);

        $downloadPath = $downloadsDir.'/'.$filename;
        $finalFilename = $filename;

        if (is_dir($downloadPath)) {
            $files = array_values(array_diff(scandir($downloadPath), ['.', '..']));
            if (count($files) === 1 && is_file($downloadPath.'/'.$files[0])) {
                $finalFilename = $files[0];
            }
        }

        Download::where('uid', $uid)->update(['filename' => $finalFilename]);

        return $finalFilename;
    }

    public static function formatDownload(Download $download): array
    {
        $uid = $download->uid;
        $source = $download->source;
        $url = $download->url;
        $title = $download->title;
        $filename = $download->filename;
        $downloadedItems = $download->downloaded_items;
        $totalItems = $download->total_items;
        $variant = $download->variant;
        $status = $download->status;
        $createdAt = $download->created_at;

        return [
            'uid' => $uid,
            'source' => $source,
            'url' => $url,
            'title' => $title,
            'filename' => $filename,
            'downloaded_items' => $downloadedItems,
            'total_items' => $totalItems,
            'variant' => $variant,
            'status' => $status,
            'created_at' => $createdAt,
            'downloadUrl' => null,
        ];
    }
}

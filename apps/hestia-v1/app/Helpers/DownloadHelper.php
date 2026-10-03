<?php

namespace App\Helpers;

use App\Events\DownloadProgressUpdated;
use App\Events\DownloadStatusUpdated;
use App\Models\Download;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Process;

class DownloadHelper
{
    private const URL_SOURCE_MAP = [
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
        ['patterns' => ['instagram.com'], 'source' => 'instagram'],
        ['patterns' => ['redgifs.com'], 'source' => 'redgifs'],
        ['patterns' => ['e-hentai.org', 'exhentai.org'], 'source' => 'e-hentai'],
        ['patterns' => ['bunkr'], 'source' => 'bunkr'],
        ['patterns' => ['tiktok.com'], 'source' => 'tiktok'],
        ['patterns' => ['bandcamp.com'], 'source' => 'bandcamp'],
        ['patterns' => ['facebook.com'], 'source' => 'facebook'],
        ['patterns' => ['xvideos.com'], 'source' => 'xvideos'],
        ['patterns' => ['youtube.com', 'youtu.be'], 'source' => 'youtube'],
        ['patterns' => ['v2ph.com', 'v2ph.net'], 'source' => 'v2ph'],
    ];

    private const SOURCE_TOOL_MAP = [
        '1fichier' => 'real-debrid',
        '4shared' => 'real-debrid',
        'brupload' => 'real-debrid',
        'clicknupload' => 'real-debrid',
        'dailymotion' => 'real-debrid',
        'dailyuploads' => 'real-debrid',
        'ddownload' => 'real-debrid',
        'dropbox' => 'real-debrid',
        'filefactory' => 'real-debrid',
        'filespace' => 'real-debrid',
        'filestore' => 'real-debrid',
        'gigapeta' => 'real-debrid',
        'google-drive' => 'real-debrid',
        'hexupload' => 'real-debrid',
        'hitfile' => 'real-debrid',
        'icloud' => 'real-debrid',
        'isra' => 'real-debrid',
        'katfile' => 'real-debrid',
        'mediafire' => 'real-debrid',
        'mega' => 'real-debrid',
        'prefiles' => 'real-debrid',
        'rapidgator' => 'real-debrid',
        'redtube' => 'real-debrid',
        'scribd' => 'real-debrid',
        'send' => 'real-debrid',
        'sendspace' => 'real-debrid',
        'turbobit' => 'real-debrid',
        'uploady' => 'real-debrid',
        'vimeo' => 'real-debrid',
        'voe' => 'real-debrid',
        'worldbytez' => 'real-debrid',
        'youporn' => 'real-debrid',

        'instagram' => 'gallery-dl',
        'tiktok' => 'gallery-dl',
        'redgifs' => 'gallery-dl',
        'e-hentai' => 'gallery-dl',
        'bunkr' => 'gallery-dl',

        'facebook' => 'yt-dlp',
        'bandcamp' => 'yt-dlp',
        'xvideos' => 'yt-dlp',
        'youtube' => 'yt-dlp',

        'v2ph' => 'v2ph',
    ];

    public static function getSourceFromUrl(string $url): string
    {
        if (str_starts_with($url, 'magnet:')) {
            return 'magnet';
        }

        foreach (self::URL_SOURCE_MAP as $entry) {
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
        if ($source === 'magnet') {
            return 'real-debrid';
        }

        return self::SOURCE_TOOL_MAP[$source] ?? 'yt-dlp';
    }

    private static function processEnv(): array
    {
        return [
            'PYTHONUNBUFFERED' => '1',
            'HOME' => $_SERVER['HOME'] ?? posix_getpwuid(posix_getuid())['dir'] ?? '/tmp',
            'PATH' => getenv('PATH') ?: '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin',
        ];
    }

    private static function downloadsDir(): string
    {
        return config('hestia.dirs.downloads', storage_path('app/downloads'));
    }

    private static function stripYouTubePlaylist(string $url): string
    {
        if (!str_contains($url, 'youtube.com/watch') && !str_contains($url, 'youtu.be/')) {
            return $url;
        }

        $parsed = parse_url($url);
        parse_str($parsed['query'] ?? '', $params);

        if (!isset($params['v'])) {
            return $url;
        }

        return 'https://www.youtube.com/watch?v=' . $params['v'];
    }

    public static function downloadWithYtDlp(string $uid, string $url, ?string $format = null): string
    {
        $downloadsDir = self::downloadsDir();

        $command = [config('hestia.bins.yt_dlp'), '--newline', '--progress', '--trim-filenames', '200'];

        if ($format === 'mp3') {
            array_push($command, '-x', '--audio-format', 'mp3');
        } elseif ($format === 'mp4') {
            array_push($command, '--remux-video', 'mp4');
        } elseif ($format === 'default') {

        }

        array_push($command, '-P', $downloadsDir, '--print', 'after_move:filepath', $url);

        Log::info('[DownloadHelper] yt-dlp command: '.implode(' ', $command));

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
                    Log::debug('[yt-dlp] '.$line);
                } else {
                    Log::debug('[yt-dlp:stderr] '.$line);
                }

                // yt-dlp may output [download] progress to either stdout or stderr depending on version
                if (preg_match('/\[download\]\s+([\d.]+)%/', $line, $matches)) {
                    $now = microtime(true);

                    if ($now - $lastBroadcastAt >= 1.0) {
                        DownloadProgressUpdated::dispatch($uid, (float) $matches[1]);
                        $lastBroadcastAt = $now;
                    }
                }
            }
        });

        $stdout = implode("\n", $stdoutLines);

        Log::info('[DownloadHelper] yt-dlp finished', ['returnCode' => $process->getExitCode()]);

        if (! $process->isSuccessful()) {
            throw new \RuntimeException("yt-dlp failed (exit {$process->getExitCode()}): {$stdout}");
        }

        $filename = basename(trim(end($stdoutLines) ?: ''));

        Log::info('[DownloadHelper] yt-dlp downloaded filename: '.$filename);

        Download::where('uid', $uid)->update(['filename' => $filename]);

        return $filename;
    }

    public static function downloadWithGalleryDl(string $uid, string $url): string
    {
        $downloadsDir = self::downloadsDir();

        $command = [
            config('hestia.bins.gallery_dl'),
            '--cookies-from-browser', config('hestia.browser'),
            '-o', 'base-directory='.$downloadsDir,
            '--exec-after', 'echo {_directory}',
            $url,
        ];

        Log::info('[DownloadHelper] gallery-dl command: '.implode(' ', $command));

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
                    Log::debug('[gallery-dl] '.$line);
                } else {
                    Log::debug('[gallery-dl:stderr] '.$line);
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
        Log::info('[DownloadHelper] gallery-dl finished', ['returnCode' => $process->getExitCode()]);

        if (! $process->isSuccessful()) {
            throw new \RuntimeException("gallery-dl failed (exit {$process->getExitCode()}): {$stdout}");
        }

        // The last non-empty line is the directory path echoed via --exec-after
        $lines = array_filter(array_map('trim', explode("\n", $stdout)));
        $directoryPath = end($lines);
        $filename = basename((string) $directoryPath);

        Log::info('[DownloadHelper] gallery-dl directory: '.$directoryPath);

        $downloadPath = $downloadsDir.'/'.$filename;
        $finalFilename = $filename;

        if (is_dir($downloadPath)) {
            $files = array_values(array_diff(scandir($downloadPath), ['.', '..']));
            if (count($files) === 1 && is_file($downloadPath.'/'.$files[0])) {
                $finalFilename = $files[0];
            }
        }

        Log::info('[DownloadHelper] gallery-dl final filename: '.$finalFilename);

        Download::where('uid', $uid)->update(['filename' => $finalFilename]);

        return $finalFilename;
    }

    public static function downloadFromV2ph(string $uid, string $url): void
    {
        $baseUrl = strtok($url, '?');
        $downloadsDir = self::downloadsDir();

        Log::info('[V2PH] Starting download', ['uid' => $uid, 'url' => $url]);

        // --- Extract cookies from Brave via yt-dlp ---
        Log::info('[V2PH] Extracting cookies from Brave...');
        $cookies = self::v2phGetCookies();
        Log::info('[V2PH] Extracted cookies: '.($cookies ?: '(none found)'));

        // --- Phase 1: Collect all image URLs across pages ---
        Log::info('[V2PH] Phase 1: Collecting image URLs...');

        $allImageUrls = [];
        $currentPage = 1;
        $title = 'untitled';

        while (true) {
            $pageUrl = $currentPage === 1 ? $baseUrl : $baseUrl.'?page='.$currentPage;
            Log::info('[V2PH] Scanning page: '.$currentPage.' ('.$pageUrl.')');

            $html = self::v2phFetchPage($pageUrl, $cookies, $baseUrl);

            if ($html === null) {
                Log::info('[V2PH] Failed to fetch page, stopping pagination');
                break;
            }

            if ($currentPage === 1) {
                $title = self::v2phExtractTitle($html);
                Log::info('[V2PH] Gallery title: '.$title);
                Download::where('uid', $uid)->update(['title' => $title]);
            }

            $imageUrls = self::v2phExtractImageUrls($html);
            $allImageUrls = array_merge($allImageUrls, $imageUrls);
            Log::info('[V2PH] Found '.count($imageUrls).' images on page '.$currentPage);

            if (! self::v2phHasNextPage($html)) {
                Log::info('[V2PH] No next page found, pagination complete');
                break;
            }

            $currentPage++;
            $delay = rand(5, 10);
            Log::info("[V2PH] Waiting {$delay}s before next page...");
            sleep($delay);
        }

        $allImageUrls = array_unique($allImageUrls);
        $totalImages = count($allImageUrls);

        Log::info('[V2PH] Total images found: '.$totalImages);

        Download::where('uid', $uid)->update([
            'total_items' => $totalImages,
            'downloaded_items' => 0,
        ]);

        // --- Phase 2: Download all images ---
        Log::info('[V2PH] Phase 2: Downloading images...');

        $sanitizedTitle = self::v2phSanitize($title);
        $albumFolder = $downloadsDir.'/'.$sanitizedTitle;

        if (! is_dir($albumFolder)) {
            mkdir($albumFolder, 0755, true);
        }

        Log::info('[V2PH] Saving to album folder: '.$albumFolder);

        foreach (array_values($allImageUrls) as $i => $imageUrl) {
            $num = $i + 1;
            Log::info("[V2PH] Downloading image {$num}/{$totalImages}: {$imageUrl}");

            $response = Http::withHeaders([
                'Cookie' => $cookies,
                'User-Agent' => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
                'Referer' => 'https://www.v2ph.com/',
            ])->get($imageUrl);

            if (! $response->successful()) {
                Log::warning("[V2PH] Failed to download image {$num}: HTTP {$response->status()}");
            } else {
                $extension = pathinfo(parse_url($imageUrl, PHP_URL_PATH), PATHINFO_EXTENSION) ?: 'jpg';
                $filename = $sanitizedTitle.' - '.str_pad((string) $num, 5, '0', STR_PAD_LEFT).'.'.$extension;
                file_put_contents($albumFolder.'/'.$filename, $response->body());

                Log::info("[V2PH] Saved: {$filename}");
            }

            Download::where('uid', $uid)->update(['downloaded_items' => $num]);

            $delay = rand(3, 5);
            usleep($delay * 1000000);
        }

        Log::info('[V2PH] Download complete. Total images: '.$totalImages);

        Download::where('uid', $uid)->update(['status' => 'completed']);
    }

    private static function v2phGetCookies(): string
    {
        exec(
            escapeshellarg(config('hestia.bins.yt_dlp')).' --cookies-from-browser '.escapeshellarg(config('hestia.browser')).' --cookies /tmp/v2ph-cookies.txt --skip-download "https://www.youtube.com/watch?v=kvO_nHnvPtQ" 2>&1',
            $output,
            $returnCode
        );

        Log::info('[V2PH] yt-dlp cookie extraction exit code: '.$returnCode);

        $cookieFile = file_get_contents('/tmp/v2ph-cookies.txt');
        if ($cookieFile === false) {
            Log::warning('[V2PH] Cookie file not found at /tmp/v2ph-cookies.txt');

            return '';
        }

        $cookies = [];
        foreach (explode("\n", $cookieFile) as $line) {
            if (str_contains($line, 'v2ph.com') && ! str_starts_with($line, '#')) {
                $parts = explode("\t", $line);
                if (count($parts) >= 7) {
                    $cookies[] = trim($parts[5]).'='.trim($parts[6]);
                }
            }
        }

        return implode('; ', $cookies);
    }

    private static function v2phFetchPage(string $pageUrl, string $cookies, string $baseUrl): ?string
    {
        for ($attempt = 1; $attempt <= 3; $attempt++) {
            try {
                $response = Http::timeout(30)
                    ->withHeaders([
                        'Cookie' => $cookies,
                        'User-Agent' => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
                        'Referer' => $baseUrl,
                    ])
                    ->get($pageUrl);

                if ($response->status() === 200) {
                    return $response->body();
                }

                Log::info("[V2PH] Page {$pageUrl} returned {$response->status()}, attempt {$attempt}/3");
            } catch (\Throwable $e) {
                Log::info("[V2PH] Page {$pageUrl} request failed, attempt {$attempt}/3: ".$e->getMessage());
            }

            if ($attempt < 3) {
                sleep(3);
            }
        }

        return null;
    }

    private static function v2phExtractTitle(string $html): string
    {
        preg_match('/<h1 class="h5 text-center mb-3">([^<]+)<\/h1>/', $html, $matches);

        return isset($matches[1]) ? trim($matches[1]) : 'untitled';
    }

    private static function v2phExtractImageUrls(string $html): array
    {
        preg_match_all(
            '/(?:src|data-src)="(https:\/\/cdn\.v2ph\.com\/photos\/[^"]+)"/',
            $html,
            $matches
        );

        return array_unique($matches[1]);
    }

    private static function v2phHasNextPage(string $html): bool
    {
        return str_contains($html, '">Next</a>');
    }

    private static function v2phSanitize(string $name): string
    {
        return preg_replace('/[\/\\\\?%*:|"<>]/', '-', $name) ?? $name;
    }

    public static function processDownload(string $jobId, array $payload = []): void
    {
        $uid = $payload['uid'];
        $format = $payload['format'] ?? null;

        Log::info('[processDownloadsssss] Starting', ['uid' => $uid, 'format' => $format, 'jobId' => $jobId]);

        $download = Download::where('uid', $uid)->first();
        if (! $download) {
            throw new \RuntimeException('Download not found: '.$uid);
        }

        Log::info('[processDownload] Found download', ['url' => $download->url]);

        $cleanUrl = self::stripYouTubePlaylist($download->url);
        if ($cleanUrl !== $download->url) {
            Log::info('[processDownload] Stripped YouTube playlist from URL', ['original' => $download->url, 'clean' => $cleanUrl]);
            Download::where('uid', $uid)->update(['url' => $cleanUrl]);
            $download->url = $cleanUrl;
        }

        Download::where('uid', $download->uid)->update(['status' => 'downloading']);
        DownloadStatusUpdated::dispatch($download->uid, 'downloading');

        $source = self::getSourceFromUrl($download->url);
        $tool = self::getToolFromSource($source);

        Log::info("[processDownload] source={$source} tool={$tool}");

        try {
            if ($tool === 'real-debrid') {
                Log::info('[processDownload] Using Real-Debrid');
                RealDebridHelper::download($download->uid, $download->url);
            }

            if ($tool === 'v2ph') {
                Log::info('[processDownload] Using V2PH downloader');
                self::downloadFromV2ph($download->uid, $download->url);
            }

            if ($tool === 'gallery-dl') {
                Log::info('[processDownload] Using gallery-dl (with yt-dlp fallback)');
                try {
                    self::downloadWithGalleryDl($download->uid, $download->url);
                } catch (\Throwable $e) {
                    Log::warning('[processDownload] gallery-dl failed, falling back to yt-dlp: '.$e->getMessage());
                    self::downloadWithYtDlp($download->uid, $download->url, $format);
                }
            }

            if ($tool === 'yt-dlp') {
                Log::info('[processDownload] Using yt-dlp (with gallery-dl fallback)');
                try {
                    self::downloadWithYtDlp($download->uid, $download->url, $format);
                } catch (\Throwable $e) {
                    Log::warning('[processDownload] yt-dlp failed, falling back to gallery-dl: '.$e->getMessage());
                    self::downloadWithGalleryDl($download->uid, $download->url);
                }
            }

            Log::info('[processDownload] Download succeeded, marking completed');
            Download::where('uid', $download->uid)->update(['status' => 'completed']);
            DownloadStatusUpdated::dispatch($download->uid, 'completed');
        } catch (\Throwable $error) {
            Log::error('[HESTIA MEDIA DOWNLOADER] Error: '.$error->getMessage(), [
                'uid' => $download->uid,
                'url' => $download->url,
                'trace' => $error->getTraceAsString(),
            ]);
            Download::where('uid', $download->uid)->update(['status' => 'failed']);
            DownloadStatusUpdated::dispatch($download->uid, 'failed');
            throw $error;
        }
    }
}

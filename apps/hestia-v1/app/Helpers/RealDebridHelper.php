<?php

namespace App\Helpers;

use App\Events\DownloadProgressUpdated;
use App\Models\Download;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class RealDebridHelper
{
    private const BASE_URL = 'https://api.real-debrid.com/rest/1.0';

    private static function apiKey(): string
    {
        return config('hestia.real_debrid_api_key', '');
    }

    private static function downloadsDir(): string
    {
        return config('hestia.dirs.downloads', storage_path('app/downloads'));
    }

    /**
     * Make an authenticated request to the Real-Debrid API.
     */
    private static function rdRequest(string $endpoint, string $method = 'GET', array $data = [], bool $expectJson = true): mixed
    {
        $url = self::BASE_URL.$endpoint;

        Log::info('[RD] Request: '.$method.' '.$url, ['data' => $data]);

        $client = Http::withHeaders([
            'Authorization' => 'Bearer '.self::apiKey(),
        ]);

        $response = match ($method) {
            'POST' => $client->asForm()->post($url, $data),
            default => $client->get($url),
        };

        if (! $expectJson) {
            Log::info('[RD] Response: (no content)');

            return null;
        }

        $result = $response->json();
        Log::info('[RD] Response', ['result' => $result]);

        return $result;
    }

    /**
     * Unrestrict a premium link to get a direct download URL.
     */
    public static function unrestrictTorrentLink(string $link): string
    {
        Log::info('[RD] Unrestricting link: '.$link);

        $result = self::rdRequest('/unrestrict/link', 'POST', ['link' => $link]);

        if (! empty($result['error'])) {
            throw new \RuntimeException("Real-Debrid API error: {$result['error']} (code: {$result['error_code']})");
        }

        Log::info('[RD] Unrestricted download URL: '.$result['download']);

        return $result['download'];
    }

    /**
     * Add a magnet link to Real-Debrid and return the torrent ID.
     */
    public static function addMagnetLink(string $magnetUri): string
    {
        Log::info('[RD] Adding magnet: '.$magnetUri);

        $result = self::rdRequest('/torrents/addMagnet', 'POST', ['magnet' => $magnetUri]);

        if (! empty($result['error'])) {
            throw new \RuntimeException("Real-Debrid API error: {$result['error']} (code: {$result['error_code']})");
        }

        Log::info('[RD] Torrent ID: '.$result['id']);

        return $result['id'];
    }

    /**
     * Get the current status and metadata for a torrent.
     */
    public static function getTorrentStatus(string $torrentId): array
    {
        Log::info('[RD] Getting torrent info: '.$torrentId);

        $result = self::rdRequest('/torrents/info/'.$torrentId);

        if (! empty($result['error'])) {
            throw new \RuntimeException("Real-Debrid API error: {$result['error']} (code: {$result['error_code']})");
        }

        return $result;
    }

    /**
     * Select all files in a torrent for download.
     */
    public static function selectAllTorrentFiles(string $torrentId): void
    {
        Log::info('[RD] Selecting files for torrent: '.$torrentId);

        $info = self::rdRequest('/torrents/info/'.$torrentId);

        if (! empty($info['error'])) {
            throw new \RuntimeException("Real-Debrid API error: {$info['error']} (code: {$info['error_code']})");
        }

        $fileIds = implode(',', array_column($info['files'], 'id'));

        Log::info('[RD] Selected file IDs: '.$fileIds);

        self::rdRequest('/torrents/selectFiles/'.$torrentId, 'POST', ['files' => $fileIds], false);
    }

    /**
     * Download a URL (direct link or magnet) via Real-Debrid.
     * Supports single-file and multi-file (torrent) downloads.
     *
     * Returns the filename or folder name saved to the downloads directory.
     */
    public static function download(string $uid, string $url): string
    {
        Log::info('[RD] Starting download', ['uid' => $uid, 'url' => $url]);

        $downloadsDir = self::downloadsDir();
        if (! is_dir($downloadsDir)) {
            mkdir($downloadsDir, 0755, true);
        }

        $downloadUrls = [];

        Log::info('[RD] Processing direct link');
        $downloadUrls[] = self::unrestrictTorrentLink($url);

        $lastBroadcastAt = 0.0;
        $totalFiles = count($downloadUrls);

        if ($totalFiles === 1) {
            // Single file — download directly to downloads directory
            $downloadUrl = $downloadUrls[0];
            Log::info('[RD] Final download URL: '.$downloadUrl);

            $filename = rawurldecode(basename(parse_url($downloadUrl, PHP_URL_PATH)));
            $filepath = $downloadsDir.'/'.$filename;

            Log::info('[RD] Downloading to: '.$filepath);

            self::streamDownload($uid, $downloadUrl, $filepath, $lastBroadcastAt, 0.0, 1.0);

            Log::info('[RD] Single file download complete: '.$filename);

            Download::where('uid', $uid)->update(['filename' => $filename]);

            return $filename;
        }

        // Multiple files (torrent) — download to a named subfolder
        $folderName = '[Torrent] '.$uid;
        $downloadFolder = $downloadsDir.'/'.$folderName;

        if (! is_dir($downloadFolder)) {
            mkdir($downloadFolder, 0755, true);
        }

        foreach ($downloadUrls as $i => $downloadUrl) {
            Log::info('[RD] Final download URL: '.$downloadUrl);

            $filename = rawurldecode(basename(parse_url($downloadUrl, PHP_URL_PATH)));
            $filepath = $downloadFolder.'/'.$filename;

            Log::info('[RD] Downloading to: '.$filepath);

            self::streamDownload($uid, $downloadUrl, $filepath, $lastBroadcastAt, $i / $totalFiles, 1.0 / $totalFiles);

            Log::info('[RD] File downloaded: '.$filename);
        }

        Log::info('[RD] All files downloaded to folder: '.$folderName);

        Download::where('uid', $uid)->update(['filename' => $folderName]);

        return $folderName;
    }

    /**
     * Download a list of already-unrestricted direct URLs to the downloads directory.
     * Used by MonitorTorrentJob after the RD caching phase is complete.
     */
    public static function downloadLinks(string $uid, array $directUrls): string
    {
        $downloadsDir = self::downloadsDir();
        if (! is_dir($downloadsDir)) {
            mkdir($downloadsDir, 0755, true);
        }

        $lastBroadcastAt = 0.0;
        $totalFiles = count($directUrls);

        if ($totalFiles === 1) {
            $downloadUrl = $directUrls[0];
            $filename = rawurldecode(basename(parse_url($downloadUrl, PHP_URL_PATH)));
            $filepath = $downloadsDir.'/'.$filename;

            Log::info('[RD] Downloading torrent file to: '.$filepath);
            self::streamDownload($uid, $downloadUrl, $filepath, $lastBroadcastAt, 0.0, 1.0);

            Download::where('uid', $uid)->update(['filename' => $filename]);

            return $filename;
        }

        $folderName = '[Torrent] '.$uid;
        $downloadFolder = $downloadsDir.'/'.$folderName;

        if (! is_dir($downloadFolder)) {
            mkdir($downloadFolder, 0755, true);
        }

        foreach ($directUrls as $i => $downloadUrl) {
            $filename = rawurldecode(basename(parse_url($downloadUrl, PHP_URL_PATH)));
            $filepath = $downloadFolder.'/'.$filename;

            Log::info('[RD] Downloading torrent file to: '.$filepath);
            self::streamDownload($uid, $downloadUrl, $filepath, $lastBroadcastAt, $i / $totalFiles, 1.0 / $totalFiles);
        }

        Download::where('uid', $uid)->update(['filename' => $folderName]);

        return $folderName;
    }

    /**
     * Download a file via curl with live progress broadcasting.
     *
     * $progressOffset and $progressScale allow multi-file downloads to report
     * a combined overall percentage, e.g. file 2 of 4 → offset=0.5, scale=0.25.
     */
    private static function streamDownload(
        string $uid,
        string $url,
        string $filepath,
        float &$lastBroadcastAt,
        float $progressOffset = 0.0,
        float $progressScale = 1.0,
    ): void {
        $fp = fopen($filepath, 'wb');
        if ($fp === false) {
            throw new \RuntimeException("Failed to open for writing: {$filepath}");
        }

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_FILE => $fp,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_NOPROGRESS => false,
            CURLOPT_PROGRESSFUNCTION => function ($ch, float $downloadTotal, float $downloaded) use ($uid, &$lastBroadcastAt, $progressOffset, $progressScale): void {
                if ($downloadTotal <= 0) {
                    return;
                }

                $now = microtime(true);

                if ($now - $lastBroadcastAt >= 1.0) {
                    $overall = ($progressOffset + ($downloaded / $downloadTotal) * $progressScale) * 100;
                    DownloadProgressUpdated::dispatch($uid, round($overall, 1));
                    $lastBroadcastAt = $now;
                }
            },
        ]);

        curl_exec($ch);
        $error = curl_error($ch);
        curl_close($ch);
        fclose($fp);

        if ($error) {
            throw new \RuntimeException("curl download failed: {$error}");
        }
    }
}

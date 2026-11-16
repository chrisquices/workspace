<?php

namespace App\Services;

use App\Events\DownloadProgressUpdated;
use App\Models\Download;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class RealDebridService
{
    private const string BASE_URL = 'https://api.real-debrid.com/rest/1.0';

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
    private static function rdRequest(string $endpoint, string $method = 'GET', array $data = []): mixed
    {
        try {
            $url = self::BASE_URL.$endpoint;

            Log::info('[RealDebridService] API request', [
                'method' => 'rdRequest()',
                'args' => ['httpMethod' => $method, 'url' => $url, 'data' => $data],
            ]);

            $client = Http::withHeaders([
                'Authorization' => 'Bearer '.self::apiKey(),
            ]);

            $response = match ($method) {
                'POST' => $client->asForm()->post($url, $data),
                default => $client->get($url),
            };

            $result = $response->json();
            Log::info('[RealDebridService] API response', [
                'method' => 'rdRequest()',
                'args' => ['result' => $result],
            ]);

            return $result;

        } catch (ConnectionException $e) {
            throw new RuntimeException('Real-Debrid connection failed: '.$e->getMessage(), previous: $e);
        }
    }

    /**
     * Unrestrict a premium link to get a direct download URL.
     */
    public static function unrestrict(string $link): string
    {
        Log::info('[RealDebridService] Unrestricting link', [
            'method' => 'unrestrict()',
            'args' => compact('link'),
        ]);

        $result = self::rdRequest('/unrestrict/link', 'POST', ['link' => $link]);

        if (! empty($result['error'])) {
            throw new RuntimeException("Real-Debrid API error: {$result['error']} (code: {$result['error_code']})");
        }

        Log::info('[RealDebridService] Link unrestricted', [
            'method' => 'unrestrict()',
            'args' => ['downloadUrl' => $result['download']],
        ]);

        return $result['download'];
    }

    /**
     * Fetch the user's Real-Debrid download history (raw API response).
     *
     * @return array<int, array<string, mixed>>
     */
    public static function listDownloads(int $page = 1, int $limit = 100): array
    {
        $result = self::rdRequest("/downloads?page=$page&limit=$limit");

        return is_array($result) ? $result : [];
    }

    /**
     * Return normalized download records from the Real-Debrid API.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function getDownloads(int $page = 1, int $limit = 100): array
    {
        return collect(self::listDownloads($page, $limit))
            ->map(fn (array $item) => [
                'uid' => $item['id'],
                'source' => $item['host'] ?? 'real-debrid',
                'url' => $item['link'] ?? '',
                'title' => null,
                'filename' => $item['filename'] ?? null,
                'downloaded_items' => 0,
                'total_items' => 1,
                'status' => 'completed',
                'created_at' => $item['generated'] ?? null,
                'download_url' => $item['download'] ?? null,
            ])
            ->values()
            ->all();
    }

    /**
     * Download a URL (direct link or magnet) via Real-Debrid.
     * Supports single-file and multi-file (torrent) downloads.
     *
     * Returns the filename or folder name saved to the download's directory.
     */
    public static function download(string $uid, string $url): string
    {
        Log::info('[RealDebridService] Starting download', [
            'method' => 'download()',
            'args' => compact('uid', 'url'),
        ]);

        $downloadsDir = self::downloadsDir();
        if (! is_dir($downloadsDir)) {
            mkdir($downloadsDir, 0755, true);
        }

        $downloadUrls = [];

        Log::info('[RealDebridService] Processing direct link', [
            'method' => 'download()',
        ]);
        $downloadUrls[] = self::unrestrict($url);

        $lastBroadcastAt = 0.0;
        $totalFiles = count($downloadUrls);

        if ($totalFiles === 1) {
            // Single file — download directly to downloads directory
            $downloadUrl = $downloadUrls[0];
            Log::info('[RealDebridService] Final download URL resolved', [
                'method' => 'download()',
                'args' => compact('downloadUrl'),
            ]);

            $filename = rawurldecode(basename(parse_url($downloadUrl, PHP_URL_PATH)));
            $filepath = $downloadsDir.'/'.$filename;

            Log::info('[RealDebridService] Downloading file', [
                'method' => 'download()',
                'args' => compact('filepath'),
            ]);

            self::streamDownload($uid, $downloadUrl, $filepath, $lastBroadcastAt);

            Log::info('[RealDebridService] Single file download complete', [
                'method' => 'download()',
                'args' => compact('filename'),
            ]);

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
            Log::info('[RealDebridService] Final download URL resolved', [
                'method' => 'download()',
                'args' => compact('downloadUrl'),
            ]);

            $filename = rawurldecode(basename(parse_url($downloadUrl, PHP_URL_PATH)));
            $filepath = $downloadFolder.'/'.$filename;

            Log::info('[RealDebridService] Downloading file', [
                'method' => 'download()',
                'args' => compact('filepath'),
            ]);

            self::streamDownload($uid, $downloadUrl, $filepath, $lastBroadcastAt, $i / $totalFiles, 1.0 / $totalFiles);

            Log::info('[RealDebridService] File downloaded', [
                'method' => 'download()',
                'args' => compact('filename'),
            ]);
        }

        Log::info('[RealDebridService] All torrent files downloaded', [
            'method' => 'download()',
            'args' => compact('folderName'),
        ]);

        Download::where('uid', $uid)->update(['filename' => $folderName]);

        return $folderName;
    }

    /**
     * Download a file via curl with live progress broadcasting.
     *
     * $progressOffset and $progressScale allow multi-file downloads to report
     * a combined overall percentage, for example, file 2 of 4 → offset=0.5, scale=0.25.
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
            throw new RuntimeException("Failed to open for writing: $filepath");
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
            throw new RuntimeException("curl download failed: $error");
        }
    }
}

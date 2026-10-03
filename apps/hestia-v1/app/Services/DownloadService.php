<?php

namespace App\Services;

use App\Helpers\DownloadHelper;
use App\Jobs\MonitorTorrentJob;
use App\Models\Category;
use App\Models\Download;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class DownloadService
{
    public static function getBreadcrumbs(): array
    {
        return [['uid' => null, 'name' => 'Downloads']];
    }

    public static function getSidebarItems(): array
    {
        $allCategories = Category::query()
            ->where('module', 'downloads')
            ->orderBy('order')
            ->get();

        if ($allCategories->isEmpty()) {
            return [];
        }

        $result = [];

        foreach ($allCategories as $category) {
            $result[] = [
                'uid' => $category->uid,
                'name' => $category->name,
                'depth' => 0,
                'parent_uid' => null,
            ];
        }

        return $result;
    }

    public static function getDownload(string $uid): ?Download
    {
        return Download::where('uid', $uid)->first();
    }

    public static function getDownloads(): array
    {
        try {

            return Download::query()
                ->whereNull('deleted_at')
                ->orderByDesc('created_at')
                ->get([
                    'uid', 'source', 'url', 'title',
                    'filename', 'downloaded_items', 'total_items', 'status', 'created_at',
                ])
                ->map(fn (Download $d) => [
                    'uid' => $d->uid,
                    'source' => $d->source,
                    'url' => $d->url,
                    'title' => $d->title,
                    'filename' => $d->filename,
                    'downloaded_items' => $d->downloaded_items,
                    'total_items' => $d->total_items,
                    'status' => $d->status,
                    'created_at' => $d->created_at,
                ])
                ->values()
                ->toArray();
        } catch (\Throwable $e) {
            Log::error('[DownloadService] getDownloads error', ['error' => $e->getMessage()]);

            return [];
        }
    }

    public static function queueDownload(string $url, ?string $format = null): array
    {
        $download = self::storeDownload($url);

        if (str_starts_with($url, 'magnet:')) {
            MonitorTorrentJob::dispatch($download->uid, $url)->onQueue('downloads');
        } else {
            dispatch(function () use ($download, $format) {
                DownloadHelper::processDownload($download->uid, ['uid' => $download->uid, 'url' => $download->url, 'format' => $format]);
            })->onQueue('default');
        }

        return ['success' => true, 'message' => 'Download queued'];
    }

    public static function storeDownload(string $url): Download
    {
        $source = DownloadHelper::getSourceFromUrl($url);

        return Download::create([
            'uid' => Str::uuid()->toString(),
            'source' => $source,
            'url' => $url,
            'title' => null,
            'filename' => null,
            'downloaded_items' => 0,
            'total_items' => 0,
            'status' => 'queued',
        ]);
    }

    public static function updateDownload(string $uid, array $updates): void
    {
        Download::where('uid', $uid)->update($updates);
    }

    public static function cancelDownload(string $downloadUid): array
    {
        try {
            Download::where('uid', $downloadUid)->update(['status' => 'cancelled']);

            DB::table('jobs')
                ->where('payload', 'LIKE', '%"uid":"'.$downloadUid.'"%')
                ->delete();

            return ['success' => true, 'message' => 'Download cancelled'];
        } catch (\Throwable $e) {
            Log::error('[DownloadService] cancelDownload error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to cancel download'];
        }
    }

    public static function restartDownload(string $downloadUid): array
    {
        try {
            $download = self::getDownload($downloadUid);

            if (! $download) {
                return ['success' => false, 'message' => 'Download not found'];
            }

            $download->update([
                'status' => 'downloading',
                'downloaded_items' => 0,
                'total_items' => 0,
            ]);

            dispatch(function () use ($download) {
                DownloadHelper::processDownload($download->uid, ['uid' => $download->uid, 'url' => $download->url, 'format' => null]);
            })->onQueue('downloads');

            return ['success' => true, 'message' => 'Download queued for restart'];
        } catch (\Throwable $e) {
            Log::error('[DownloadService] restartDownload error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to restart download'];
        }
    }

    public static function deleteDownload(string $downloadUid): array
    {
        try {
            Download::where('uid', $downloadUid)->update([
                'status' => 'cancelled',
                'deleted_at' => now(),
            ]);

            return ['success' => true, 'message' => 'Download deleted'];
        } catch (\Throwable $e) {
            Log::error('[DownloadService] deleteDownload error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to delete download'];
        }
    }
}

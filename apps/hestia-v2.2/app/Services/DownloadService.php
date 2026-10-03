<?php

namespace App\Services;

use App\Events\DownloadStatusUpdated;
use App\Helpers\DownloadHelper;
use App\Models\Category;
use App\Models\Download;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class DownloadService
{
    public static function getDownloads(string $categoryUid = 'general'): array
    {
        if ($categoryUid === 'real-debrid') {
            return RealDebridService::getDownloads();
        }

        $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

        return Download::query()
            ->select('uid', 'source', 'url', 'title', 'filename', 'variant', 'downloaded_items', 'total_items', 'status', 'created_at')
            ->where('category_id', $categoryId)
            ->whereNull('deleted_at')
            ->orderByDesc('created_at')
            ->get()
            ->toBase()
            ->map(function ($download) {
                return DownloadHelper::formatDownload($download);
            })
            ->values()
            ->toArray();
    }

    public static function queueDownload(string $categoryUid, string $url, ?string $variant = 'default'): array
    {
        try {
            if (! DownloadHelper::isSupportedUrl($categoryUid, $url)) {
                return ['success' => false, 'message' => 'Download URL is not supported for this category'];
            }

            if ($categoryUid === 'real-debrid') {
                try {
                    RealDebridService::unrestrict($url);
                } catch (Throwable $exception) {
                    return ['success' => false, 'message' => $exception->getMessage()];
                }

                return ['success' => true, 'message' => 'Download link sent to Real-Debrid'];
            }

            $source = DownloadHelper::getSourceFromUrl($url);

            $category = Category::where('uid', $categoryUid)->first();
            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $download = Download::create([
                'category_id' => $category->id,
                'uid' => Str::uuid()->toString(),
                'source' => $source,
                'url' => $url,
                'title' => null,
                'filename' => null,
                'variant' => $variant,
                'downloaded_items' => 0,
                'total_items' => 0,
                'status' => 'queued',
            ]);

            dispatch(function () use ($download) {
                self::processDownload($download->uid);
            })->onQueue('downloads');

            return ['success' => true, 'message' => 'Download queued'];
        } catch (Throwable $exception) {
            Log::channel('downloads')->error('Download queue failed', [
                'method' => 'queueDownload()',
                'args' => compact('categoryUid', 'url', 'variant'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to queue download'];
        }
    }

    public static function processDownload(string $downloadUid): void
    {
        try {
            // Get Download
            $download = Download::where('uid', $downloadUid)->first();
            if (! $download) {
                throw new RuntimeException('Download not found: '.$downloadUid);
            }

            // Sanitize URL
            $sanitizedUrl = DownloadHelper::sanitizeUrl($download->url);

            // If sanitization happened, update the source download URL on record
            if ($sanitizedUrl !== $download->url) {
                Download::where('uid', $download->uid)->update(['url' => $sanitizedUrl]);
                $download->url = $sanitizedUrl;
            }

            try {
                // Get URL source and the tool to be used (yt-dlp, gallery-dl, etc)
                $source = DownloadHelper::getSourceFromUrl($download->url);
                $tool = DownloadHelper::getToolFromSource($source);

                // Start download
                Download::where('uid', $download->uid)->update(['status' => 'downloading']);
                DownloadStatusUpdated::dispatch($download->uid, 'downloading');

                if ($tool === 'gallery-dl') {
                    DownloadHelper::downloadWithGalleryDl($download->uid, $download->url);
                } elseif ($tool === 'yt-dlp') {
                    DownloadHelper::downloadWithYtDlp($download->uid, $download->url, $download->variant);
                } else {
                    throw new RuntimeException("Unsupported source $source for URL: $download->url");
                }

                // Complete download
                Download::where('uid', $download->uid)->update(['status' => 'completed']);
                DownloadStatusUpdated::dispatch($download->uid, 'completed');

            } catch (Throwable $exception) {

                // Fail download
                Download::where('uid', $download->uid)->update(['status' => 'failed']);
                DownloadStatusUpdated::dispatch($download->uid, 'failed');

                Log::channel('downloads')->error('Download processing failed', [
                    'method' => 'processDownload()',
                    'args' => compact('downloadUid'),
                    'exception' => $exception,
                ]);
            }
        } catch (Throwable $exception) {
            Log::channel('downloads')->error('Download setup failed', [
                'method' => 'processDownload()',
                'args' => compact('downloadUid'),
                'exception' => $exception,
            ]);
        }
    }

    public static function cancelDownload(string $downloadUid): array
    {
        try {
            Download::where('uid', $downloadUid)->update(['status' => 'cancelled']);

            DB::table('jobs')
                ->where('payload', 'LIKE', '%"uid":"'.$downloadUid.'"%')
                ->delete();

            return ['success' => true, 'message' => 'Download cancelled'];
        } catch (Throwable $exception) {
            Log::channel('downloads')->error('Download cancel failed', [
                'method' => 'cancelDownload()',
                'args' => compact('downloadUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to cancel download'];
        }
    }

    public static function restartDownload(string $downloadUid): array
    {
        try {
            $download = Download::where('uid', $downloadUid)->first();

            if (! $download) {
                return ['success' => false, 'message' => 'Download not found'];
            }

            $download->update([
                'status' => 'downloading',
                'downloaded_items' => 0,
                'total_items' => 0,
            ]);

            dispatch(function () use ($download) {
                self::processDownload($download->uid);
            })->onQueue('downloads');

            return ['success' => true, 'message' => 'Download queued for restart'];
        } catch (Throwable $exception) {
            Log::channel('downloads')->error('Download restart failed', [
                'method' => 'restartDownload()',
                'args' => compact('downloadUid'),
                'exception' => $exception,
            ]);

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
        } catch (Throwable $exception) {
            Log::channel('downloads')->error('Download delete failed', [
                'method' => 'deleteDownload()',
                'args' => compact('downloadUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to delete download'];
        }
    }
}

<?php

namespace App\Jobs;

use App\Events\DownloadProgressUpdated;
use App\Events\DownloadStatusUpdated;
use App\Helpers\RealDebridHelper;
use App\Models\Download;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class MonitorTorrentJob implements ShouldQueue
{
    use Queueable;

    public int $timeout = 7200;

    public int $tries = 1;

    public function __construct(
        public string $uid,
        public string $url,
    ) {}

    public function handle(): void
    {
        Log::info('[MonitorTorrentJob] Starting', ['uid' => $this->uid]);

        Download::where('uid', $this->uid)->update(['status' => 'caching']);
        DownloadStatusUpdated::dispatch($this->uid, 'caching');

        try {
            $torrentId = RealDebridHelper::addMagnetLink($this->url);
            Download::where('uid', $this->uid)->update(['real_debrid_id' => $torrentId]);
            RealDebridHelper::selectAllTorrentFiles($torrentId);

            $info = $this->pollUntilReady($torrentId);

            if ($info === null) {
                Download::where('uid', $this->uid)->update(['status' => 'failed']);
                DownloadStatusUpdated::dispatch($this->uid, 'failed');

                return;
            }

            $directUrls = array_map(
                fn (string $link) => RealDebridHelper::unrestrictTorrentLink($link),
                $info['links']
            );

            $uid = $this->uid;

            dispatch(function () use ($uid, $directUrls): void {
                Download::where('uid', $uid)->update(['status' => 'downloading']);
                DownloadStatusUpdated::dispatch($uid, 'downloading');

                RealDebridHelper::downloadLinks($uid, $directUrls);

                Download::where('uid', $uid)->update(['status' => 'completed']);
                DownloadStatusUpdated::dispatch($uid, 'completed');
            })->onQueue('downloads');

        } catch (\Throwable $e) {
            Log::error('[MonitorTorrentJob] Failed', ['uid' => $this->uid, 'error' => $e->getMessage()]);
            Download::where('uid', $this->uid)->update(['status' => 'failed']);
            DownloadStatusUpdated::dispatch($this->uid, 'failed');
            throw $e;
        }
    }

    /**
     * Poll Real-Debrid every 5 seconds until the torrent is downloaded or fails.
     * Returns the final torrent info, or null on terminal failure or cancellation.
     */
    private function pollUntilReady(string $torrentId): ?array
    {
        $terminalFailureStatuses = ['error', 'virus', 'dead', 'magnet_error'];

        while (true) {
            sleep(5);

            $download = Download::where('uid', $this->uid)->first();
            if (! $download || $download->status === 'cancelled') {
                Log::info('[MonitorTorrentJob] Cancelled while waiting', ['uid' => $this->uid]);

                return null;
            }

            $info = RealDebridHelper::getTorrentStatus($torrentId);

            Log::info('[MonitorTorrentJob] RD status', [
                'uid' => $this->uid,
                'status' => $info['status'],
                'progress' => $info['progress'] ?? 0,
            ]);

            if (! empty($info['filename'])) {
                Download::where('uid', $this->uid)->update(['title' => $info['filename']]);
            }

            DownloadProgressUpdated::dispatch($this->uid, (float) ($info['progress'] ?? 0));

            if ($info['status'] === 'downloaded') {
                return $info;
            }

            if (in_array($info['status'], $terminalFailureStatuses, true)) {
                Log::error('[MonitorTorrentJob] RD terminal failure', ['status' => $info['status']]);

                return null;
            }
        }
    }
}

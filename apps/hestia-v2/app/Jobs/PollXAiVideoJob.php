<?php

namespace App\Jobs;

use App\Events\XAiVideoStatusUpdated;
use App\Models\XAiGeneration;
use App\Services\XAiService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class PollXAiVideoJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 30;

    public int $backoff = 10;

    public function __construct(public string $generationUid) {}

    public function handle(): void
    {
        $generation = XAiGeneration::where('uid', $this->generationUid)->firstOrFail();

        Log::channel('xai')->info('[PollXAiVideoJob] Polling video generation', [
            'method' => 'handle()',
            'args' => ['generationUid' => $this->generationUid],
        ]);

        $result = XAiService::pollVideoGeneration($generation->provider_generation_id);

        if (! $result['success'] || $result['status'] === 'failed') {
            $generation->update(['status' => 'failed']);
            Cache::forget('xai_generating');
            XAiVideoStatusUpdated::dispatch($this->generationUid, 'failed');

            return;
        }

        if ($result['status'] === 'succeeded') {
            $localUrl = $result['url'] ? XAiService::storeVideoResult($generation, $result['url']) : null;

            $generation->update([
                'status' => 'succeeded',
                'result_url' => $localUrl,
            ]);
            Cache::forget('xai_generating');
            XAiVideoStatusUpdated::dispatch($this->generationUid, 'succeeded', $localUrl);

            return;
        }

        self::dispatch($this->generationUid)->delay(now()->addSeconds(10));
    }

    public function failed(\Throwable $exception): void
    {
        Cache::forget('xai_generating');

        XAiGeneration::where('uid', $this->generationUid)->update(['status' => 'failed']);

        XAiVideoStatusUpdated::dispatch($this->generationUid, 'failed');
    }
}

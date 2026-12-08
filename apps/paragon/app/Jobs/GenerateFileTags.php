<?php

namespace App\Jobs;

use App\Services\FileTagService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class GenerateFileTags implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public int $timeout = 180;

    public int $backoff = 5;

    public bool $failOnTimeout = true;

    public function __construct(public int $fileId, private readonly FileTagService $tagService) {}

    public function handle(): void
    {
        $this->tagService->generate($this->fileId, retry: $this->attempts() > 1);
    }

    public function failed(?Throwable $exception): void
    {
        $this->tagService->markFailed($this->fileId);
    }
}

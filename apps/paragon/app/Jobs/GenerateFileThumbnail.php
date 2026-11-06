<?php

namespace App\Jobs;

use App\Services\FileService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class GenerateFileThumbnail implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 60;

    public int $backoff = 10;

    public bool $failOnTimeout = true;

    public function __construct(public int $fileId, private readonly FileService $fileService) {}

    public function handle(): void
    {
        $this->fileService->generateThumbnail($this->fileId);
    }

    public function failed(?Throwable $exception): void
    {
        $this->fileService->completeThumbnail($this->fileId);
    }
}

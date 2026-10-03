<?php

namespace App\Jobs;

use App\Helpers\IndexHelper;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class IndexScrapeJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(public string $indexSectionUid) {}

    public function handle(): void
    {
        IndexHelper::pullData($this->indexSectionUid);
    }
}

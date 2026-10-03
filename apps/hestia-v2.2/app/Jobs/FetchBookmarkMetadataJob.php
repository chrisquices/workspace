<?php

namespace App\Jobs;

use App\Helpers\BookmarkHelper;
use App\Services\BookmarkService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class FetchBookmarkMetadataJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public string $bookmarkUid,
        public string $url
    ) {}

    public function handle(): void
    {
        $metadata = BookmarkHelper::getUrlMetadata($this->url);

        BookmarkService::updateBookmark(
            bookmarkUid: $this->bookmarkUid,
            title: $metadata['title'],
            favicon: $metadata['faviconBase64'],
        );
    }
}

<?php

namespace App\Helpers;

use App\Models\IndexItem;
use Illuminate\Support\Facades\Cache;

class IndexHelper
{
    public static function isIndexPullingData(): ?string
    {
        return Cache::get('index_pull_data_running');
    }

    public static function formatIndexItem(IndexItem $indexItem): array
    {
        $uid = $indexItem->uid;
        $title = $indexItem->title;
        $url = $indexItem->url;
        $thumbUrl = FileHelper::getThumbUrl($uid);
        $isFavorite = $indexItem->is_favorite;
        $createdAt = $indexItem->created_at?->toISOString() ?? '';
        $metadata = $indexItem->metadata ?? [];

        return [
            'uid' => $uid,
            'title' => $title,
            'url' => $url,
            'thumbUrl' => $thumbUrl,
            'isFavorite' => $isFavorite,
            'createdAt' => $createdAt,
            'metadata' => $metadata,
        ];
    }

    public static function userAgent(): string
    {
        return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    }

    public static function normalizeTitle(string $title): string
    {
        $result = preg_replace(
            ['/\s*-\s*/', '/\([^)]*\)/', '/\[[^]]*/', '/\s+/'],
            [' ', '', '', ' '],
            $title
        );

        return strtolower(trim($result ?? $title));
    }
}

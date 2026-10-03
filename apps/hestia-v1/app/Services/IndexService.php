<?php

namespace App\Services;

use App\Helpers\IndexHelper;
use App\Models\IndexSection;
use App\Models\IndexSectionItem;
use Illuminate\Support\Facades\Log;

class IndexService
{
    public static function ensureIndexSectionsExist()
    {
        $existingSections = IndexSection::all()->map(fn ($s) => $s->uid)->toArray();

        $sectionsToCreate = [
            'explore',
            'laravel-jobs',
            'anime',
            'youtube',
            'twitch',
            'tiktok',
            'instagram',
            'cosplay',
            'booru',
        ];

        foreach ($sectionsToCreate as $section) {
            if (! in_array($section, $existingSections)) {
                IndexSection::create([
                    'uid' => $section,
                    'name' => ucfirst($section),
                    'urls' => [],
                ]);
            }
        }
    }

    public static function getSidebarItems(): array
    {
        $sidebarItems = [
            [
                'uid' => 'youtube',
                'name' => 'YouTube',
                'href' => route('index.show', ['indexSectionUid' => 'youtube']),
                'isCategory' => false,
                'children' => [],
            ],
            [
                'uid' => 'twitch',
                'name' => 'Twitch',
                'href' => route('index.show', ['indexSectionUid' => 'twitch']),
                'isCategory' => false,
                'children' => [],
            ],
            [
                'uid' => 'tiktok',
                'name' => 'TikTok',
                'href' => route('index.show', ['indexSectionUid' => 'tiktok']),
                'isCategory' => false,
                'children' => [],
            ],
        ];

        if (!app()->environment('demo')) {
            array_push($sidebarItems,
                [
                    'uid' => 'cosplay',
                    'name' => 'Cosplay',
                    'href' => route('index.show', ['indexSectionUid' => 'cosplay']),
                    'isCategory' => false,
                    'children' => [],
                ],
                [
                    'uid' => 'booru',
                    'name' => 'Booru',
                    'href' => route('index.show', ['indexSectionUid' => 'booru']),
                    'isCategory' => false,
                    'children' => [],
                ]
            );
        }

        return $sidebarItems;
    }

    public static function getBreadcrumbs(?string $indexSectionUid): array
    {
        $indexSections = self::getSidebarItems();
        $section = collect($indexSections)->first(fn ($c) => $c['uid'] === $indexSectionUid);

        return $section ? [['uid' => $section['uid'], 'name' => $section['name']]] : [];
    }

    public static function isValidCategoryUid(string $uid): bool
    {
        $categories = self::getSidebarItems();

        return collect($categories)->where('uid', $uid)->isNotEmpty();
    }

    public static function getSelectedIndexSection(string $indexSectionUid)
    {
        $section = collect(self::getSidebarItems())
            ->first(fn ($c) => $c['uid'] === $indexSectionUid);

        if (! $section) {
            return null;
        }

        $record = IndexSection::where('uid', $indexSectionUid)->first();

        $section['urls'] = $record?->urls ?? [];

        return $section;
    }

    public static function getIndexSections($indexSectionUid): array
    {
        return IndexSection::query()
            ->select('uid', 'name', 'urls', 'banned_keywords', 'prioritized_keywords')
            ->where('uid', $indexSectionUid)
            ->get()
            ->map(function ($indexSection) {
                return IndexHelper::formatIndexSection($indexSection);
            })
            ->values()
            ->toArray();
    }

    public static function getIndexSectionItems($indexSectionUid)
    {
        $indexSection = IndexSection::query()
            ->select('id')
            ->where('uid', $indexSectionUid)
            ->firstOrFail();

        return IndexSectionItem::query()
            ->where('index_section_id', $indexSection->id)
            ->where('is_archived', false)
            ->orderByDesc('is_favorite')
            ->orderBy('title')
            ->get()
            ->map(function ($indexSectionItem) {
                return IndexHelper::formatIndexSectionItem($indexSectionItem);
            })
            ->values()
            ->toArray();
    }

    public static function updateIndexSection(string $indexSectionUid, ?string $urls): array
    {
        try {
            $urlsArray = $urls
                ? array_values(array_filter(array_map('trim', explode(',', $urls))))
                : [];

            IndexSection::query()
                ->where('uid', $indexSectionUid)
                ->update([
                    'urls' => json_encode($urlsArray),
                ]);

            return ['success' => true, 'message' => 'Index section updated successfully'];
        } catch (\Throwable $e) {
            Log::error('[IndexService] updateIndexSection error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to update index section'];
        }
    }

    public static function archiveIndexSectionItem(string $indexSectionItemUid): array
    {
        try {
            IndexSectionItem::query()
                ->where('uid', $indexSectionItemUid)
                ->update([
                    'is_archived' => true,
                ]);

            return ['success' => true, 'message' => 'Index section item archived successfully'];
        } catch (\Throwable $e) {
            Log::error('[IndexService] archiveIndexSectionItem error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to archive index section item'];
        }
    }

    public static function archiveAllIndexSectionItems(string $indexSectionUid): array
    {
        try {
            $indexSection = IndexSection::query()
                ->select('id')
                ->where('uid', $indexSectionUid)
                ->firstOrFail();

            IndexSectionItem::query()
                ->where('index_section_id', $indexSection->id)
                ->update([
                    'is_archived' => true,
                ]);

            return ['success' => true, 'message' => 'Items archived successfully'];
        } catch (\Throwable $e) {
            Log::error('[IndexService] archiveAllIndexSectionItems error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to archive items'];
        }
    }

    public static function getIndexPreferences()
    {
        $user = auth()->user();
        $preferences = $user?->preference ?? null;

        return [
            'indexBannedKeywords' => $preferences?->index_banned_keywords ?? '',
            'indexFavoriteKeywords' => $preferences?->index_favorite_keywords ?? '',
        ];
    }
}

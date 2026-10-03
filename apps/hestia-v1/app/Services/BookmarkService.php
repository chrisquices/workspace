<?php

namespace App\Services;

use App\Helpers\BookmarkHelper;
use App\Models\Bookmark;
use App\Models\Category;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class BookmarkService
{
    public static function getBreadcrumbs(string $categoryUid): array
    {
        $category = Category::query()
            ->select('uid', 'name')
            ->where('uid', $categoryUid)
            ->firstOrFail();

        return [['uid' => $category->uid, 'name' => $category->name]];
    }

    public static function getSidebarItems(): array
    {
        $categories = Category::query()
            ->select('id', 'uid', 'name')
            ->where('module', 'bookmarks')
            ->orderBy('order')
            ->get();

        $result = [];

        foreach ($categories as $category) {
            $result[] = [
                'uid' => $category->uid,
                'name' => $category->name,
                'href' => route('bookmarks.show', ['categoryUid' => $category->uid]),
                'isCategory' => true,
                'children' => [],
            ];
        }

        return $result;
    }

    public static function getBookmark(string $url): ?array
    {
        try {
            $bookmark = Bookmark::query()
                ->select('uid', 'title', 'url', 'favicon')
                ->where('url', $url)
                ->first();

            if (! $bookmark) {
                return null;
            }

            return [
                'uid' => $bookmark->uid,
                'title' => $bookmark->title,
                'url' => $bookmark->url,
                'favicon' => $bookmark->favicon,
            ];

        } catch (\Throwable $e) {
            Log::error('[BookmarkService] getBookmark error', ['error' => $e->getMessage()]);

            return null;
        }
    }

    public static function getBookmarks(string $categoryUid): array
    {
        try {
            $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

            return Bookmark::query()
                ->select('uid', 'title', 'url', 'favicon')
                ->where('category_id', $categoryId)
                ->get()
                ->map(function ($bookmark) {
                    return BookmarkHelper::formatBookmark($bookmark);
                })
                ->values()
                ->toArray();

        } catch (\Throwable $e) {
            Log::error('[BookmarkService] getBookmarks error', ['error' => $e->getMessage()]);

            return [];
        }
    }

    public static function storeBookmark(string $categoryUid, string $url): array
    {
        try {
            $existing = self::getBookmark($url);

            if ($existing) {
                return ['success' => false, 'message' => 'Bookmark already exists'];
            }

            $uid = Str::uuid()->toString();
            $metadata = BookmarkHelper::getUrlMetadata($url);
            $title = $metadata['title'] ?: $url;
            $favicon = $metadata['faviconBase64'] ?? null;
            $matchedCategoryId = CategoryService::getCategoryIdByUid($categoryUid);

            Bookmark::create([
                'uid' => $uid,
                'category_id' => $matchedCategoryId,
                'title' => $title,
                'url' => $url,
                'favicon' => $favicon,
            ]);

            return ['success' => true, 'message' => 'Bookmark saved successfully'];
        } catch (\Throwable $e) {
            Log::error('[BookmarkService] storeBookmark error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to save bookmark'];
        }
    }

    public static function moveBookmark(string $bookmarkUid, ?string $targetCategoryUid): array
    {
        try {
            $targetCategoryId = CategoryService::getCategoryIdByUid($targetCategoryUid);

            if ($targetCategoryId === null) {
                return ['success' => false, 'message' => 'Target category not found'];
            }

            Bookmark::query()
                ->where('uid', $bookmarkUid)
                ->update([
                    'category_id' => $targetCategoryId,
                ]);

            return ['success' => true, 'message' => 'Bookmark moved successfully'];
        } catch (\Throwable $e) {
            Log::error('[BookmarkService] moveBookmark error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to move bookmark'];
        }
    }

    public static function deleteBookmark(string $bookmarkUid): array
    {
        try {
            Bookmark::where('uid', $bookmarkUid)->delete();

            return ['success' => true, 'message' => 'Bookmark deleted successfully'];
        } catch (\Throwable $e) {
            Log::error('[BookmarkService] deleteBookmark error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to delete bookmark'];
        }
    }

    public static function restoreLastDeletedBookmark(): array
    {
        try {
            $latest = Bookmark::query()
                ->withTrashed()
                ->whereNotNull('deleted_at')
                ->orderByDesc('deleted_at')
                ->value('deleted_at');

            if (! $latest) {
                return ['success' => false, 'message' => 'No deleted bookmarks to restore'];
            }

            Bookmark::query()
                ->withTrashed()
                ->where('deleted_at', $latest)
                ->update([
                    'deleted_at' => null,
                ]);

            return ['success' => true, 'message' => 'Bookmarks restored successfully'];
        } catch (\Throwable $e) {
            Log::error('[BookmarkService] restoreLastDeletedBookmark error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to restore bookmarks'];
        }
    }
}

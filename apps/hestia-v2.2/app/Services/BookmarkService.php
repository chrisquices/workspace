<?php

namespace App\Services;

use App\Events\BookmarkMetadataUpdated;
use App\Helpers\BookmarkHelper;
use App\Jobs\FetchBookmarkMetadataJob;
use App\Models\Bookmark;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class BookmarkService
{
    public static function getBookmarks(string $categoryUid): array
    {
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
    }

    public static function storeBookmark(string $categoryUid, string $url): array
    {
        try {
            $bookmark = Bookmark::where('url', $url)->first();

            if ($bookmark) {
                return ['success' => false, 'message' => 'Bookmark already exists'];
            }

            $matchedCategoryId = CategoryService::getCategoryIdByUid($categoryUid);

            $bookmark = Bookmark::create([
                'uid' => Str::uuid()->toString(),
                'category_id' => $matchedCategoryId,
                'title' => 'Loading',
                'url' => $url,
                'favicon' => null,
            ]);

            FetchBookmarkMetadataJob::dispatch($bookmark->uid, $url);

            return ['success' => true, 'message' => 'Bookmark created successfully'];
        } catch (Throwable $exception) {
            Log::channel('bookmarks')->error('Bookmark store failed', [
                'method' => 'storeBookmark()',
                'args' => compact('categoryUid', 'url'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to create bookmark'];
        }
    }

    public static function updateBookmark(string $bookmarkUid, ?string $title, ?string $favicon): array
    {
        try {
            $bookmark = Bookmark::where('uid', $bookmarkUid)->first();

            if (! $bookmark) {
                return ['success' => false, 'message' => 'Bookmark not found'];
            }

            $bookmark->update([
                'title' => $title ?: $bookmark->url,
                'favicon' => $favicon,
            ]);

            BookmarkMetadataUpdated::dispatch($bookmark->uid, $bookmark->title, $bookmark->favicon);

            return ['success' => true, 'message' => 'Bookmark updated successfully'];
        } catch (Throwable $exception) {
            Log::channel('bookmarks')->error('Bookmark update failed', [
                'method' => 'updateBookmark()',
                'args' => compact('bookmarkUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to update bookmark'];
        }
    }

    public static function moveBookmark(string $bookmarkUid, ?string $targetCategoryUid): array
    {
        try {
            $targetCategoryId = CategoryService::getCategoryIdByUid($targetCategoryUid);

            Bookmark::query()
                ->where('uid', $bookmarkUid)
                ->update([
                    'category_id' => $targetCategoryId,
                ]);

            return ['success' => true, 'message' => 'Bookmark moved successfully'];
        } catch (Throwable $exception) {
            Log::channel('bookmarks')->error('Bookmark move failed', [
                'method' => 'moveBookmark()',
                'args' => compact('bookmarkUid', 'targetCategoryUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to move bookmark'];
        }
    }

    public static function deleteBookmark(string $bookmarkUid): array
    {
        try {
            Bookmark::where('uid', $bookmarkUid)->delete();

            return ['success' => true, 'message' => 'Bookmark deleted successfully'];
        } catch (Throwable $exception) {
            Log::channel('bookmarks')->error('Bookmark delete failed', [
                'method' => 'deleteBookmark()',
                'args' => compact('bookmarkUid'),
                'exception' => $exception,
            ]);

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
        } catch (Throwable $exception) {
            Log::channel('bookmarks')->error('Bookmark restore failed', [
                'method' => 'restoreLastDeletedBookmark()',
                'args' => [],
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to restore bookmarks'];
        }
    }
}

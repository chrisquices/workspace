<?php

namespace App\Http\Controllers;

use App\Http\Requests\Bookmarks\DeleteRequest;
use App\Http\Requests\Bookmarks\MoveRequest;
use App\Http\Requests\Bookmarks\StoreRequest;
use App\Services\BookmarkService;
use App\Services\CategoryService;
use Inertia\Inertia;

class BookmarkController extends Controller
{
    public function index()
    {
        $categories = CategoryService::getCategoriesByModule('bookmarks');

        if (empty($categories)) {
            return redirect()->route('dashboard.index');
        }

        $default = collect($categories)->firstWhere('is_default', true) ?? $categories[0];

        return redirect()->route('bookmarks.show', $default['uid']);
    }

    public function store(StoreRequest $request)
    {
        $validated = $request->validated();

        $result = BookmarkService::storeBookmark(
            categoryUid: $validated['categoryUid'],
            url: $validated['url']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function move(MoveRequest $request)
    {
        $validated = $request->validated();

        $result = BookmarkService::moveBookmark(
            bookmarkUid: $validated['bookmarkUid'],
            targetCategoryUid: $validated['targetUid'] ?? null
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = BookmarkService::deleteBookmark(
            bookmarkUid: $validated['bookmarkUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function restoreLastDeleted()
    {
        $result = BookmarkService::restoreLastDeletedBookmark();

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid($categoryUid);

        if (! $isValidCategory) {
            return redirect()->route('bookmarks.index');
        }

        $selectedCategory = CategoryService::getCategoryByUidOrFileUid($categoryUid);
        $sidebarItems = BookmarkService::getSidebarItems();
        $breadcrumbs = BookmarkService::getBreadcrumbs($categoryUid);
        $bookmarks = BookmarkService::getBookmarks($categoryUid);

        return Inertia::render('Bookmarks/Index', [
            'sidebarItems' => $sidebarItems,
            'breadcrumbs' => $breadcrumbs,
            'selectedCategory' => $selectedCategory,
            'bookmarks' => $bookmarks,
        ]);
    }
}

<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\CategoryHelper;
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
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::Bookmarks);

        return redirect()->route('bookmarks.show', $defaultCategoryUid);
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
        $isValidCategory = CategoryService::isValidCategoryUid(Module::Bookmarks, $categoryUid);

        if (! $isValidCategory) {
            return redirect()->route('bookmarks.index');
        }

        $categories = CategoryService::getCategories(Module::Bookmarks);
        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $categoryUid);
        $bookmarks = BookmarkService::getBookmarks($categoryUid);

        return Inertia::render('Bookmarks/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'bookmarks' => $bookmarks,
        ]);
    }
}

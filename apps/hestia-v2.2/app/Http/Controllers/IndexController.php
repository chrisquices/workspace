<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\CategoryHelper;
use App\Helpers\IndexHelper;
use App\Http\Requests\Index\DeleteAllIndexItemsRequest;
use App\Http\Requests\Index\DeleteIndexItemRequest;
use App\Http\Requests\Index\ScrapeRequest;
use App\Jobs\IndexScrapeJob;
use App\Services\CategoryService;
use App\Services\IndexService;
use Inertia\Inertia;

class IndexController extends Controller
{
    public function index()
    {
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::Index);

        return redirect()->route('index.show', $defaultCategoryUid);
    }

    public function pullData(ScrapeRequest $request)
    {
        $validated = $request->validated();

        IndexScrapeJob::dispatch($validated['categoryUid']);

        return back()->with('success', 'Pulling data');
    }

    public function archiveIndexItem(DeleteIndexItemRequest $request)
    {
        $validated = $request->validated();

        $result = IndexService::archiveIndexItem(
            indexItemUid: $validated['indexItemUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function archiveAllIndexItems(DeleteAllIndexItemsRequest $request)
    {
        $validated = $request->validated();

        $result = IndexService::archiveAllIndexItems(
            categoryUid: $validated['categoryUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid(Module::Index, $categoryUid);

        if (! $isValidCategory) {
            return redirect()->route('index.index');
        }

        $categories = CategoryService::getCategories(Module::Index);
        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $categoryUid);
        $indexItems = IndexService::getIndexItems($categoryUid);
        $indexSettings = IndexService::getIndexSettings();
        $isIndexPullingData = IndexHelper::isIndexPullingData();

        return Inertia::render('Index/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'indexItems' => $indexItems,
            'indexSettings' => $indexSettings,
            'isIndexPullingData' => $isIndexPullingData,
        ]);
    }
}

<?php

namespace App\Http\Controllers;

use App\Helpers\IndexHelper;
use App\Http\Requests\Index\DeleteAllIndexSectionItemsRequest;
use App\Http\Requests\Index\DeleteIndexSectionItemRequest;
use App\Http\Requests\Index\ScrapeRequest;
use App\Http\Requests\Index\UpdateIndexSectionRequest;
use App\Jobs\IndexScrapeJob;
use App\Services\IndexService;
use Inertia\Inertia;

class IndexController extends Controller
{
    public function index()
    {
        IndexService::ensureIndexSectionsExist();

        $sidebarItems = IndexService::getSidebarItems();
        $indexPreferences = IndexService::getIndexPreferences();
        $isIndexPullingData = IndexHelper::isIndexPullingData();
        $isDemo = app()->environment('demo');

        return Inertia::render('Index/Index', [
            'sidebarItems' => $sidebarItems,
            'breadcrumbs' => [],
            'selectedIndexSection' => null,
            'indexSectionItems' => [],
            'indexPreferences' => $indexPreferences,
            'isIndexPullingData' => $isIndexPullingData,
            'isDemo' => $isDemo,
        ]);
    }

    public function show(string $indexSectionUid)
    {
        $isValidCategory = IndexService::isValidCategoryUid($indexSectionUid);

        if (! $isValidCategory) {
            return redirect()->route('index.index');
        }

        $sidebarItems = IndexService::getSidebarItems();
        $breadcrumbs = IndexService::getBreadcrumbs($indexSectionUid);
        $selectedIndexSection = IndexService::getSelectedIndexSection($indexSectionUid);
        $indexSectionItems = IndexService::getIndexSectionItems($indexSectionUid);
        $indexSections = IndexService::getIndexSections($indexSectionUid);
        $indexPreferences = IndexService::getIndexPreferences();
        $isIndexPullingData = IndexHelper::isIndexPullingData();

        return Inertia::render('Index/Index', [
            'sidebarItems' => $sidebarItems,
            'breadcrumbs' => $breadcrumbs,
            'selectedIndexSection' => $selectedIndexSection,
            'indexSectionItems' => $indexSectionItems,
            'indexSections' => $indexSections,
            'indexPreferences' => $indexPreferences,
            'isIndexPullingData' => $isIndexPullingData,
        ]);
    }

    public function updateIndexSection(UpdateIndexSectionRequest $request)
    {
        $validated = $request->validated();

        $result = IndexService::updateIndexSection(
            indexSectionUid: $validated['indexSectionUid'],
            urls: $validated['urls'] ?? null,
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', 'Index source updated');
    }

    public function archiveIndexSectionItem(DeleteIndexSectionItemRequest $request)
    {
        $validated = $request->validated();

        $result = IndexService::archiveIndexSectionItem(
            indexSectionItemUid: $validated['indexSectionItemUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', 'Index section item deleted');
    }

    public function archiveAllIndexSectionItems(DeleteAllIndexSectionItemsRequest $request)
    {
        $validated = $request->validated();

        $result = IndexService::archiveAllIndexSectionItems(
            indexSectionUid: $validated['indexSectionUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', 'Items archived');
    }

    public function pullData(ScrapeRequest $request)
    {
        $validated = $request->validated();

        IndexScrapeJob::dispatch($validated['indexSectionUid']);

        return back()->with('success', 'Data pull started');
    }
}

<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\CategoryHelper;
use App\Http\Requests\Downloads\CancelRequest;
use App\Http\Requests\Downloads\DeleteRequest;
use App\Http\Requests\Downloads\QueueRequest;
use App\Http\Requests\Downloads\RestartRequest;
use App\Services\CategoryService;
use App\Services\DownloadService;
use Inertia\Inertia;

class DownloadController extends Controller
{
    public function index()
    {
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::Downloads);

        return redirect()->route('downloads.show', $defaultCategoryUid);
    }

    public function queue(QueueRequest $request)
    {
        $validated = $request->validated();

        $result = DownloadService::queueDownload(
            categoryUid: $validated['categoryUid'],
            url: $validated['url'],
            variant: $validated['variant'] ?? 'default',
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function cancel(CancelRequest $request)
    {
        $validated = $request->validated();

        $result = DownloadService::cancelDownload(
            downloadUid: $validated['downloadUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function restart(RestartRequest $request)
    {
        $validated = $request->validated();

        $result = DownloadService::restartDownload(
            downloadUid: $validated['downloadUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = DownloadService::deleteDownload(
            downloadUid: $validated['downloadUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid(Module::Downloads, $categoryUid);

        if (! $isValidCategory) {
            return redirect()->route('downloads.index');
        }

        $categories = CategoryService::getCategories(Module::Downloads);
        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $categoryUid);
        $downloads = DownloadService::getDownloads($categoryUid);

        return Inertia::render('Downloads/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'downloads' => $downloads,
        ]);
    }
}

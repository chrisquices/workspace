<?php

namespace App\Http\Controllers;

use App\Http\Requests\Downloads\CancelRequest;
use App\Http\Requests\Downloads\DeleteRequest;
use App\Http\Requests\Downloads\QueueRequest;
use App\Http\Requests\Downloads\RestartRequest;
use App\Services\DownloadService;
use Inertia\Inertia;

class DownloadController extends Controller
{
    public function index()
    {
        $downloads = DownloadService::getDownloads();
        $isDemo = app()->environment('demo');

        return Inertia::render('Downloads/Index', [
            'downloads' => $downloads,
            'isDemo' => $isDemo,
        ]);
    }

    public function queue(QueueRequest $request)
    {
        $validated = $request->validated();

        $result = DownloadService::queueDownload(
            url: $validated['url'],
            format: $validated['format'] ?? null,
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function cancel(CancelRequest $request)
    {
        $validated = $request->validated();

        $result = DownloadService::cancelDownload(downloadUid: $validated['downloadUid']);

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function restart(RestartRequest $request)
    {
        $validated = $request->validated();

        $result = DownloadService::restartDownload(downloadUid: $validated['downloadUid']);

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = DownloadService::deleteDownload(downloadUid: $validated['downloadUid']);

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }
}

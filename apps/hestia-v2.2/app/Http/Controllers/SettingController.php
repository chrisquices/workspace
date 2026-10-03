<?php

namespace App\Http\Controllers;

use App\Http\Requests\Settings\BatchUpdateRequest;
use App\Http\Requests\Settings\UpdateRequest;
use App\Jobs\SyncFilesFromDiskJob;
use App\Services\SettingService;
use Inertia\Inertia;

class SettingController extends Controller
{
    public function index()
    {
        $categories = [
            [
                'uid' => 'general',
                'name' => 'General',
                'url' => route('settings.index', ['uid' => 'general']),
                'icon' => 'Setting',
                'isTrueCategory' => false,
                'items' => [],
            ],
        ];

        return Inertia::render('Settings/Index', [
            'categories' => $categories,
        ]);
    }

    public function update(UpdateRequest $request)
    {
        $validated = $request->validated();

        $result = SettingService::updateSetting(
            group: $validated['group'],
            key: $validated['key'],
            value: $validated['value'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function updateMultiple(BatchUpdateRequest $request)
    {
        $validated = $request->validated();

        foreach ($validated['updates'] as $update) {
            $result = SettingService::updateSetting(
                group: $update['group'],
                key: $update['key'],
                value: $update['value'],
            );

            if (! $result['success']) {
                return back()->withErrors(['message' => $result['message']]);
            }
        }

        return back()->with('success', 'Settings updated successfully');
    }

    public function syncFilesFromDisk()
    {
        SyncFilesFromDiskJob::dispatch();

        return back()->with('success', 'Syncing files from disk');
    }
}

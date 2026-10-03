<?php

namespace App\Http\Controllers;

use App\Jobs\SyncFilesFromDiskJob;
use Inertia\Inertia;

class SettingController extends Controller
{
    public function index()
    {
        $sidebarItems = [
            [
                'uid' => 'general',
                'name' => 'General',
                'href' => route('settings.index', ['uid' => 'general']),
                'isCategory' => false,
                'children' => [],
            ],
        ];
        $isDemo = app()->environment('demo');

        return Inertia::render('Settings/Index', [
            'sidebarItems' => $sidebarItems,
            'isDemo' => $isDemo,
        ]);
    }

    public function syncFilesFromDisk()
    {
        SyncFilesFromDiskJob::dispatch();

        return back()->with('success', 'Syncing files from disk...');
    }
}

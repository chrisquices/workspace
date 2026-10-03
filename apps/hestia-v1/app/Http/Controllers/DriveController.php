<?php

namespace App\Http\Controllers;

use App\Http\Requests\Drive\CheckFolderExistsRequest;
use App\Http\Requests\Drive\DeleteRequest;
use App\Http\Requests\Drive\MoveRequest;
use App\Http\Requests\Drive\NewFolderRequest;
use App\Http\Requests\Drive\RenameRequest;
use App\Http\Requests\Drive\UploadRequest;
use App\Services\CategoryService;
use App\Services\FileService;
use Inertia\Inertia;

class DriveController extends Controller
{
    public function index()
    {
        $categories = CategoryService::getCategoriesByModule('drive');

        $default = collect($categories)->firstWhere('is_default', true) ?? $categories[0];

        return redirect()->route('drive.show', $default['uid']);
    }

    public function newFolder(NewFolderRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::storeFolder(
            categoryUid: $validated['categoryUid'],
            name: $validated['name'],
            parentFolderUid: $validated['parentFolderUid'] ?? null,
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function upload(UploadRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::uploadFile(
            file: $request->file('file'),
            categoryUid: $validated['categoryUid'],
            targetFolderUid: $validated['targetFolderUid'] ?? null,
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function rename(RenameRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::renameFile(
            uid: $validated['driveItemUid'],
            newName: $validated['newName'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function move(MoveRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::moveFile(
            uid: $validated['driveItemUid'],
            targetUid: $validated['targetUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::deleteFile(
            fileUid: $validated['driveItemUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function checkIfFolderExists(CheckFolderExistsRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::checkIfFolderExists(
            categoryUid: $validated['categoryUid'],
            parentFolderUid: $validated['parentFolderUid'] ?? null,
            folderName: $validated['folderName'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryOrFolderUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid($categoryOrFolderUid);
        $isValidFolder = FileService::isValidFolderUid($categoryOrFolderUid);

        if (! $isValidCategory && ! $isValidFolder) {
            return redirect()->route('drive.index');
        }

        $selectedCategory = CategoryService::getCategoryByUidOrFileUid($categoryOrFolderUid);
        $sidebarItems = FileService::getSidebarItems('drive');
        $breadcrumbs = FileService::getBreadcrumbs($sidebarItems, $categoryOrFolderUid);
        $selectedFolder = FileService::getFileByUid($categoryOrFolderUid);
        $driveItems = FileService::getModuleItems($categoryOrFolderUid);

        return Inertia::render('Drive/Index', [
            'sidebarItems' => $sidebarItems,
            'breadcrumbs' => $breadcrumbs,
            'selectedCategory' => $selectedCategory,
            'selectedFolder' => $selectedFolder,
            'driveItems' => $driveItems,
        ]);
    }
}

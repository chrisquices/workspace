<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\CategoryHelper;
use App\Http\Requests\Drive\CheckIfFolderExistsRequest;
use App\Http\Requests\Drive\DeleteRequest;
use App\Http\Requests\Drive\DeleteThumbRequest;
use App\Http\Requests\Drive\DownloadRequest;
use App\Http\Requests\Drive\MoveRequest;
use App\Http\Requests\Drive\NewFolderRequest;
use App\Http\Requests\Drive\RenameRequest;
use App\Http\Requests\Drive\UpdateThumbRequest;
use App\Http\Requests\Drive\UploadRequest;
use App\Services\CategoryService;
use App\Services\DriveService;
use App\Services\FileService;
use Inertia\Inertia;

class DriveController extends Controller
{
    public function index()
    {
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::Drive);

        return redirect()->route('drive.show', $defaultCategoryUid);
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

    public function checkIfFolderExists(CheckIfFolderExistsRequest $request)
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

    public function download(DownloadRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::downloadFile(
            fileUid: $validated['driveItemUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return $result;
    }

    public function updateThumb(UpdateThumbRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::updateFileThumb(
            fileUid: $validated['driveItemUid'],
            newThumbFile: $request->file('newThumbFile'),
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function deleteThumb(DeleteThumbRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::deleteFileThumb(
            fileUid: $validated['driveItemUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryOrFolderUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid(Module::Drive, $categoryOrFolderUid);
        $isValidFolder = DriveService::isValidFolderUid($categoryOrFolderUid);

        if (! $isValidCategory && ! $isValidFolder) {
            return redirect()->route('drive.index');
        }

        $categories = CategoryService::getCategories(Module::Drive);
        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $categoryOrFolderUid);
        $selectedFolder = DriveService::getFolder($categoryOrFolderUid);
        $driveItems = DriveService::getDriveItems($categoryOrFolderUid);

        return Inertia::render('Drive/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'selectedFolder' => $selectedFolder,
            'driveItems' => $driveItems,
        ]);
    }
}

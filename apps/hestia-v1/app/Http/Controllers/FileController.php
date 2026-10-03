<?php

namespace App\Http\Controllers;

use App\Http\Requests\Files\DeleteThumbRequest;
use App\Http\Requests\Files\UpdateThumbRequest;
use App\Services\FileService;

class FileController extends Controller
{
    public function info($uid)
    {
        return FileService::getFileByUid($uid);
    }

    public function stream($uid)
    {
        return FileService::streamFile($uid);
    }

    public function download($uid)
    {
        return FileService::downloadFile($uid);
    }

    public function updateThumb(UpdateThumbRequest $request)
    {
        $validated = $request->validated();

        $result = FileService::updateFileThumb(
            fileUid: $validated['fileUid'],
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
            fileUid: $validated['fileUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }
}

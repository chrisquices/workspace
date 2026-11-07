<?php

namespace App\Http\Controllers;

use App\Http\Requests\Upload\StoreUploadRequest;
use App\Services\FileService;
use Illuminate\Http\RedirectResponse;
use Throwable;

class UploadController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function store(StoreUploadRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $file = $data['file'] ?? null;

        try {
            $this->fileService->uploadFile(file: $file, userId: $user->id, clientId: $data['clientId'], parentUid: $data['parentUid'] ?? null, folderPath: $data['folderPath'] ?? []);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: $file === null ? [
                'folderPath' => 'Unable to upload the folder. Please try again.',
            ] : [
                'file' => 'Unable to upload the file. Please try again.',
            ]);
        }

        return back();
    }
}

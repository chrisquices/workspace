<?php

namespace App\Http\Controllers;

use App\Http\Requests\UploadRequest;
use App\Services\FileService;
use Illuminate\Http\RedirectResponse;
use Throwable;

class UploadController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function store(UploadRequest $request): RedirectResponse
    {
        $data = $request->validated();

        try {
            $this->fileService->uploadFile($data['file'], $request->user(), $data['clientId']);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(['file' => 'Unable to upload the file. Please try again.']);
        }

        return back();
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\Uploads\StoreUploadRequest;
use App\Services\FileService;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use Throwable;

class UploadController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function store(StoreUploadRequest $request): JsonResponse|RedirectResponse
    {
        $data = $request->validated();
        $user = $request->user();
        $file = $data['file'] ?? null;

        try {
            $this->fileService->uploadFile(file: $file, userId: $user->id, spaceUid: $data['spaceUid'], collectionUid: $data['collectionUid'], clientId: $data['clientId'], parentUid: $data['parentUid'] ?? null, folderPath: $data['folderPath'] ?? []);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages(messages: [
                'file' => $exception->getMessage(),
            ]);
        } catch (ModelNotFoundException) {
            throw ValidationException::withMessages(messages: [
                'spaceUid' => 'The space or destination folder is no longer available.',
            ]);
        } catch (Throwable $exception) {
            report($exception);

            throw ValidationException::withMessages(messages: $file === null ? [
                'folderPath' => 'Unable to upload the folder. Please try again.',
            ] : [
                'file' => 'Unable to upload the file. Please try again.',
            ]);
        }

        if ($request->expectsJson()) {
            return response()->json(data: [
                'uploaded' => true,
            ]);
        }

        return back();
    }
}

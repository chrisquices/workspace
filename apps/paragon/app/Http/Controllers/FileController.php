<?php

namespace App\Http\Controllers;

use App\Http\Requests\File\DeleteMultipleRequest;
use App\Http\Requests\File\DownloadRequest;
use App\Services\FileService;
use Illuminate\Contracts\Filesystem\FileNotFoundException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class FileController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function thumbnail(Request $request, string $uid, bool $animated = false): BinaryFileResponse
    {
        $file = $this->fileService->getFile($request->user(), $uid);
        $disk = Storage::disk($file->disk);
        $path = $animated ? $file->thumbnail_animated_path : $file->thumbnail_path;

        abort_unless($path && $disk->exists($path), 404);

        return response()->file($disk->path($path), [
            'Content-Type' => 'image/webp',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ])->setPrivate();
    }

    public function show(Request $request, string $uid): BinaryFileResponse
    {
        $file = $this->fileService->getFile($request->user(), $uid);
        $disk = Storage::disk($file->disk);

        abort_unless($disk->exists($file->path), 404);

        return response()->file($disk->path($file->path), [
            'Content-Type' => $file->mime_type,
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ])->setPrivate()->setContentDisposition('inline', $file->name);
    }

    public function download(DownloadRequest $request, string $uid): BinaryFileResponse|StreamedResponse
    {
        $file = $this->fileService->getFile($request->user(), $uid);

        try {
            $download = $this->fileService->prepareDownload($file, $request->validated('format'));
        } catch (FileNotFoundException) {
            abort(404);
        } catch (InvalidArgumentException $exception) {
            abort(422, $exception->getMessage());
        } catch (Throwable $exception) {
            report($exception);

            abort(422, 'Unable to prepare this image. Try downloading the original.');
        }

        $headers = [
            'Content-Type' => $download['mimeType'],
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ];

        if ($download['path'] !== null) {
            return response()->download($download['path'], $download['name'], $headers)->setPrivate();
        }

        $contents = $download['contents'];

        return response()->streamDownload(function () use ($contents): void {
            echo $contents;
        }, $download['name'], [
            ...$headers,
            'Content-Length' => strlen($contents),
        ])->setPrivate();
    }

    public function delete(Request $request, string $uid): RedirectResponse
    {
        $file = $this->fileService->getFile($request->user(), $uid);

        try {
            $this->fileService->deleteFile($file);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors([
                'file' => 'Unable to delete the file. Please try again.',
            ]);
        }

        return back();
    }

    public function deleteMultiple(DeleteMultipleRequest $request): RedirectResponse
    {
        try {
            $this->fileService->deleteMultiple($request->user(), $request->validated('uids'));
        } catch (ModelNotFoundException) {
            return back()->withErrors([
                'uids' => 'One or more selected assets are no longer available.',
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors([
                'uids' => 'Unable to delete all selected assets. Please try again.',
            ]);
        }

        return back();
    }
}

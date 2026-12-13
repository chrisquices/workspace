<?php

namespace App\Http\Controllers;

use App\Http\Requests\Files\AddTagsFileRequest;
use App\Http\Requests\Files\CopyFileRequest;
use App\Http\Requests\Files\DeleteMultipleFileRequest;
use App\Http\Requests\Files\DownloadFileRequest;
use App\Http\Requests\Files\DownloadMultipleFileRequest;
use App\Http\Requests\Files\IndexFileRequest;
use App\Http\Requests\Files\MoveFileRequest;
use App\Http\Requests\Files\SearchTagsFileRequest;
use App\Http\Requests\Files\StoreFileRequest;
use App\Http\Requests\Files\UpdateFileRequest;
use App\Http\Resources\File\FileResource;
use App\Services\FileService;
use App\Services\FileTagService;
use Illuminate\Contracts\Filesystem\FileNotFoundException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class FileController extends Controller
{
    public function __construct(private readonly FileService $fileService, private readonly FileTagService $tagging) {}

    public function index(IndexFileRequest $request): JsonResponse
    {
        $data = $request->validated();
        $filesRaw = $this->fileService->getFilesByUid(
            userId: $request->user()->id,
            spaceUid: $data['spaceUid'],
            collectionUid: $data['collectionUid'],
            parentUid: $data['parentUid'] ?? null,
        );

        return response()->json(data: [
            'files' => FileResource::collection(resource: $filesRaw)->resolve(request: $request),
        ]);
    }

    public function store(StoreFileRequest $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validated();
        $this->fileService->store(userId: $user->id, spaceUid: $data['spaceUid'], collectionUid: $data['collectionUid'], name: $data['name'], parentUid: $data['parentUid'] ?? null);
        $redirectUid = isset($data['parentUid']) ? 'fo-'.$data['parentUid'] : 'co-'.$data['collectionUid'];

        return to_route('spaces.show', [
            'spaceUid' => $redirectUid,
        ]);
    }

    public function update(UpdateFileRequest $request, string $uid): RedirectResponse
    {
        $user = $request->user();
        try {
            $this->fileService->update(userId: $user->id, uid: $uid, name: $request->validated(key: 'name'));
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(provider: [
                'name' => $exception->getMessage(),
            ]);
        }

        return back();
    }

    public function tagOptions(SearchTagsFileRequest $request, string $uid): JsonResponse
    {
        $user = $request->user();
        $tags = $this->tagging->searchAvailable(userId: $user->id, uid: $uid, search: $request->validated(key: 'search'));

        return response()->json(data: [
            'tags' => $tags,
        ]);
    }

    public function addTags(AddTagsFileRequest $request, string $uid): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->tagging->add(userId: $user->id, uid: $uid, tagIds: $request->validated(key: 'tagIds'));
        } catch (ModelNotFoundException) {
            return back()->withErrors(provider: [
                'tagIds' => 'This file is no longer available.',
            ]);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(provider: [
                'tagIds' => $exception->getMessage(),
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'tagIds' => 'Unable to add tags. Try again.',
            ]);
        }

        return back();
    }

    public function generateTags(Request $request, string $uid): RedirectResponse
    {
        $user = $request->user();

        try {
            if (! $this->tagging->enqueue(userId: $user->id, uid: $uid)) {
                return back()->withErrors(provider: [
                    'tags' => 'Tag generation is available for images and videos.',
                ]);
            }
        } catch (ModelNotFoundException) {
            abort(404);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'tags' => 'Could not start generating tags.',
            ]);
        }

        return back();
    }

    public function saveHash(Request $request, string $uid): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->tagging->saveHash(userId: $user->id, uid: $uid);
        } catch (ModelNotFoundException) {
            abort(404);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(provider: [
                'hash' => $exception->getMessage(),
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'hash' => 'Could not save the file hash.',
            ]);
        }

        return back();
    }

    public function move(MoveFileRequest $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validated();

        try {
            $movedUids = $this->fileService->move(userId: $user->id, sourceSpaceUid: $data['sourceSpaceUid'], destinationSpaceUid: $data['destinationSpaceUid'], destinationCollectionUid: $data['destinationCollectionUid'], uids: $data['uids'], destinationFolderUid: $data['destinationFolderUid']);
        } catch (ModelNotFoundException) {
            return back()->withErrors(provider: [
                'uids' => 'The selected files or destination folder are no longer available.',
            ]);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(provider: [
                'destinationFolderUid' => $exception->getMessage(),
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'uids' => 'Unable to move the selected files. Please try again.',
            ]);
        }

        return Inertia::flash(key: 'affectedItemUids', value: $movedUids)->back();
    }

    public function copy(CopyFileRequest $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validated();

        try {
            $copiedUids = $this->fileService->copy(userId: $user->id, sourceSpaceUid: $data['sourceSpaceUid'], destinationSpaceUid: $data['destinationSpaceUid'], destinationCollectionUid: $data['destinationCollectionUid'], uids: $data['uids'], destinationFolderUid: $data['destinationFolderUid']);
        } catch (ModelNotFoundException) {
            return back()->withErrors(provider: [
                'uids' => 'The selected files or destination folder are no longer available.',
            ]);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(provider: [
                'destinationFolderUid' => $exception->getMessage(),
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'uids' => 'Unable to copy the selected files. Please try again.',
            ]);
        }

        return Inertia::flash(key: 'affectedItemUids', value: $copiedUids)->back();
    }

    public function thumbnail(Request $request, string $uid, bool $animated = false): BinaryFileResponse
    {
        $user = $request->user();

        try {
            $display = $this->fileService->prepareDisplay(userId: $user->id, uid: $uid, thumbnail: true, animated: $animated);
        } catch (FileNotFoundException) {
            abort(404);
        }

        return response()->file(file: $display['path'], headers: [
            'Content-Type' => $display['mimeType'],
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ])->setPrivate();
    }

    public function thumbnailAnimated(Request $request, string $uid): BinaryFileResponse
    {
        return $this->thumbnail(request: $request, uid: $uid, animated: true);
    }

    public function show(Request $request, string $uid): BinaryFileResponse
    {
        $user = $request->user();

        try {
            $display = $this->fileService->prepareDisplay(userId: $user->id, uid: $uid);
        } catch (FileNotFoundException) {
            abort(404);
        }

        return response()->file(file: $display['path'], headers: [
            'Content-Type' => $display['mimeType'],
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ])->setPrivate()->setContentDisposition(disposition: 'inline', filename: $display['name']);
    }

    public function download(DownloadFileRequest $request, string $uid): BinaryFileResponse|StreamedResponse
    {
        $user = $request->user();

        try {
            $download = $this->fileService->prepareDownload(userId: $user->id, uid: $uid, format: $request->validated(key: 'format'));
        } catch (FileNotFoundException|ModelNotFoundException) {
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
            return response()->download(file: $download['path'], name: $download['name'], headers: $headers)->setPrivate();
        }

        $contents = $download['contents'];

        return response()->streamDownload(callback: function () use ($contents): void {
            echo $contents;
        }, name: $download['name'], headers: [
            ...$headers,
            'Content-Length' => strlen($contents),
        ])->setPrivate();
    }

    public function downloadMultiple(DownloadMultipleFileRequest $request): BinaryFileResponse|JsonResponse
    {
        $data = $request->validated();
        $part = (int) $data['part'];

        try {
            $download = $this->fileService->prepareMultipleDownload(userId: $request->user()->id, uids: $data['uids'], part: $part, version: $data['version'] ?? null);
        } catch (FileNotFoundException|ModelNotFoundException) {
            abort(404);
        } catch (InvalidArgumentException $exception) {
            abort(409, $exception->getMessage());
        } catch (Throwable $exception) {
            report($exception);

            abort(422, 'Unable to prepare the selected files for download.');
        }

        $headers = [
            'X-Download-Parts' => (string) $download['parts'],
            'X-Download-Version' => $download['version'],
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ];

        if ($download['path'] === null) {
            return response()->json(data: ['uid' => $download['uid']], headers: $headers);
        }

        $name = $download['parts'] === 1 ? 'files.zip' : "files-{$part}.zip";

        return response()->download(file: $download['path'], name: $name, headers: [
            ...$headers,
            'Content-Type' => 'application/zip',
        ])->setPrivate()->deleteFileAfterSend(shouldDelete: true);
    }

    public function delete(Request $request, string $uid): RedirectResponse
    {
        $user = $request->user();

        try {
            $fileDestinationRaw = $this->fileService->getFileDestination(userId: $user->id, uid: $uid);
            $this->fileService->deleteMultiple(userId: $user->id, uids: [$uid]);
        } catch (ModelNotFoundException) {
            abort(404);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'file' => 'Unable to delete the file. Please try again.',
            ]);
        }

        $redirectUid = 'co-'.$fileDestinationRaw['collectionUid'];

        return $request->header(key: 'X-Space-Return-Collection') === '1' ? to_route('spaces.show', [
            'spaceUid' => $redirectUid,
        ]) : back();
    }

    public function deleteMultiple(DeleteMultipleFileRequest $request): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->fileService->deleteMultiple(userId: $user->id, uids: $request->validated(key: 'uids'));
        } catch (ModelNotFoundException) {
            return back()->withErrors(provider: [
                'uids' => 'One or more selected files are no longer available.',
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'uids' => 'Unable to delete all selected files. Please try again.',
            ]);
        }

        return back();
    }

    public function deletePermanently(Request $request, string $uid): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->fileService->deletePermanently(userId: $user->id, uid: $uid);
        } catch (ModelNotFoundException) {
            return back()->withErrors(provider: [
                'file' => 'This item is no longer in Trash.',
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'file' => 'Unable to permanently delete this item. Please try again.',
            ]);
        }

        return back();
    }

    public function deleteMultiplePermanently(DeleteMultipleFileRequest $request): RedirectResponse
    {
        $user = $request->user();

        try {
            $this->fileService->deleteMultiplePermanently(userId: $user->id, uids: $request->validated(key: 'uids'));
        } catch (ModelNotFoundException) {
            return back()->withErrors(provider: [
                'uids' => 'One or more selected items are no longer in Trash.',
            ]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'uids' => 'Unable to permanently delete all selected items. Please try again.',
            ]);
        }

        return back();
    }
}

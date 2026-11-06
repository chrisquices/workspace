<?php

namespace App\Http\Controllers;

use App\Http\Resources\File\FileResource;
use App\Services\FileService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LibraryController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function index(Request $request): Response
    {

        $user = $request->user();

        $filesRaw = $this->fileService->getFiles(userId: $user->id);
        $libraryItems = FileResource::collection(resource: $filesRaw)->resolve();

        $foldersRaw = $this->fileService->getFolders(userId: $user->id);
        $folders = FileResource::collection(resource: $foldersRaw)->resolve();

        return Inertia::render(component: 'Library/Index', props: [
            'libraryItems' => $libraryItems,
            'folders' => $folders,
        ]);
    }
}

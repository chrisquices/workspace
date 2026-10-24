<?php

namespace App\Http\Controllers;

use App\Http\Resources\FileResource;
use App\Services\FileService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LibraryController extends Controller
{
    public function __construct(private readonly FileService $fileService) {}

    public function index(Request $request)
    {
        $filesRaw = $this->fileService->getFiles($request->user());
        $files = FileResource::collection($filesRaw)->resolve();

        return $filesRaw;
        return Inertia::render('library/Index', [
            'libraryItems' => $files,
        ]);
    }
}

<?php

namespace App\Http\Controllers;

use App\Services\MediaService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class MediaController extends Controller
{
    public function __construct(private readonly MediaService $mediaService) {}

    public function show(Request $request, string $uid): BinaryFileResponse
    {
        $path = $this->mediaService->path($request->user()->id, $uid);
        abort_if($path === null, 404);

        return response()->file($path, [
            'Cache-Control' => 'private, no-store',
            'Content-Security-Policy' => 'sandbox',
            'X-Content-Type-Options' => 'nosniff',
        ])->setPrivate();
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\Studio\GetFilePickerDataRequest;
use App\Http\Resources\Studio\FilePickerDataResource;
use App\Services\StudioService;
use Inertia\Inertia;
use Inertia\Response;

class StudioController extends Controller
{
    public function __construct(private readonly StudioService $studioService) {}

    public function index(): Response
    {
        return Inertia::render('studio/Index');
    }

    public function getFilePickerData(GetFilePickerDataRequest $request): FilePickerDataResource
    {
        $user = $request->user();
        $userId = $user->id;
        $type = $request->validated('type');

        $data = $this->studioService->getFilePickerData(userId: $userId, type: $type);

        return new FilePickerDataResource($data);
    }
}

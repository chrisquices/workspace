<?php

namespace App\Http\Controllers;

use App\Http\Resources\PreferredModelResource;use App\Services\CodeService;
use Illuminate\Http\JsonResponse;

class TestController extends Controller
{
    public function __construct(private readonly CodeService $codeService) {}

    public function index(): JsonResponse
    {
                    $preferredModelsRaw = $this->codeService->getPreferredModels();

        return response()->json(PreferredModelResource::collection(resource: $preferredModelsRaw)->resolve());
    }
}

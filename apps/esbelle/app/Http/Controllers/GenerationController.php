<?php

namespace App\Http\Controllers;

use App\Http\Requests\Generation\IndexGenerationRequest;
use App\Http\Resources\Generation\GenerationResource;
use App\Services\GenerationService;
use Inertia\Inertia;
use Inertia\Response;

class GenerationController extends Controller
{
    public function __construct(private readonly GenerationService $generationService) {}

    public function index(IndexGenerationRequest $request): Response
    {
        $data = $request->validated();
        $generations = $this->generationService->getGenerations(userId: $request->user()->id, page: (int) ($data['page'] ?? 1));
        $items = GenerationResource::collection(resource: $generations)->resolve(request: $request);

        return Inertia::render(component: 'Generations/Index', props: [
            'items' => $items,
            'pagination' => [
                'currentPage' => $generations->currentPage(),
                'lastPage' => $generations->lastPage(),
                'total' => $generations->total(),
            ],
        ]);
    }
}

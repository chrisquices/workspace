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
        $user = $request->user();

        $filters = [
            'search' => $request->validated(key: 'search') ?? '',
            'sortBy' => $request->validated(key: 'sortBy', default: 'created_at'),
            'sortDirection' => $request->validated(key: 'sortDirection', default: 'desc'),
        ];

        $itemsRaw = $this->generationService->getGenerations(
            userId: $user->id,
            search: $filters['search'],
            sortBy: $filters['sortBy'],
            sortDirection: $filters['sortDirection'],
        );
        $items = GenerationResource::collection(resource: $itemsRaw)->resolve(request: $request);

        return Inertia::render(component: 'Generations/Index', props: [
            'filters' => $filters,
            'items' => $items,
        ]);
    }
}

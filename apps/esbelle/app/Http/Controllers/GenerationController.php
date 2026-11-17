<?php

namespace App\Http\Controllers;

use App\Http\Requests\Generation\EstimateGenerationRequest;
use App\Http\Requests\Generation\IndexGenerationRequest;
use App\Http\Requests\Generation\StoreGenerationRequest;
use App\Http\Resources\Generation\GenerationEstimateResource;
use App\Http\Resources\Generation\GenerationResource;
use App\Integrations\PixelforgeApiException;
use App\Services\GenerationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class GenerationController extends Controller
{
    public function __construct(private readonly GenerationService $generationService) {}

    public function redirectToIndex(): RedirectResponse
    {
        return to_route('generations.index');
    }

    public function index(IndexGenerationRequest $request): Response
    {
        $user = $request->user();

        $filters = [
            'search' => $request->validated(key: 'search') ?? '',
            'sortBy' => $request->validated(key: 'sortBy', default: 'created_at'),
            'sortDirection' => $request->validated(key: 'sortDirection', default: 'desc'),
        ];

        $generationsRaw = $this->generationService->getGenerations(userId: $user->id, search: $filters['search'], sortBy: $filters['sortBy'], sortDirection: $filters['sortDirection']);
        $generations = GenerationResource::collection(resource: $generationsRaw)->resolve(request: $request);

        return Inertia::render(component: 'Generations/Index', props: [
            'filters' => $filters,
            'generations' => $generations,
        ]);
    }

    public function store(StoreGenerationRequest $request): RedirectResponse
    {
        $user = $request->user();
        $data = $request->validated();

        try {
            $this->generationService->storeGeneration(userId: $user->id, submissionKey: $data['submission_key'], prompt: $data['prompt'], size: $data['size'], quality: $data['quality'], referenceImages: $data['reference_images'] ?? []);
        } catch (PixelforgeApiException $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'submission_key' => 'We couldn’t check the price of your image. Please try again.',
            ]);
        }

        return to_route('generations.index');
    }

    public function estimate(EstimateGenerationRequest $request): JsonResponse
    {
        $data = $request->validated();

        try {
            $estimateRaw = $this->generationService->estimateGeneration(prompt: $data['prompt'], size: $data['size'], quality: $data['quality'], referenceImageCount: (int) $data['reference_image_count']);
        } catch (PixelforgeApiException $exception) {
            report($exception);

            return response()->json(data: [
                'message' => 'Pricing is temporarily unavailable. Please try again.',
            ], status: 503);
        }

        $estimate = GenerationEstimateResource::make(resource: $estimateRaw)->resolve(request: $request);

        return response()->json(data: [
            'estimate' => $estimate,
        ]);
    }
}

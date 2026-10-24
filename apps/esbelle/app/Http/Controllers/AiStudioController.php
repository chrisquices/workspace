<?php

namespace App\Http\Controllers;

use App\Http\Requests\AiStudio\GenerateRequest;
use App\Http\Requests\AiStudio\InspectWorkflowRequest;
use App\Services\AiStudioService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AiStudioController extends Controller
{
    public function __construct(private readonly AiStudioService $aiStudioService) {}

    public function index(): Response
    {
        return Inertia::render('ai-studio/Index', [
            'limits' => [
                'maxImages' => config()->integer('services.comfyui.max_images'),
                'maxImageSize' => config()->integer('services.comfyui.max_image_kb') * 1024,
                'maxWorkflowSize' => config()->integer('services.comfyui.max_workflow_kb') * 1024,
                'maxPromptLength' => config()->integer('services.comfyui.max_prompt_length'),
            ],
        ]);
    }

    public function inspectWorkflow(InspectWorkflowRequest $request): JsonResponse
    {
        return response()->json($this->aiStudioService->inspectWorkflow($request->file('workflow')));
    }

    public function generate(GenerateRequest $request): JsonResponse
    {
        $data = $this->aiStudioService->generate(userId: $request->user()->id, file: $request->file('workflow'), prompt: $request->validated('prompt'), promptInput: (int) $request->validated('prompt_input'), images: $request->file('images'), submissionId: $request->validated('submission_id'));

        return response()->json($data, 202);
    }

    public function show(Request $request, string $job): JsonResponse
    {
        return response()->json($this->aiStudioService->getJob($request->user()->id, $job));
    }
}

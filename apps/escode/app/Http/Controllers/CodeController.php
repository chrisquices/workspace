<?php

namespace App\Http\Controllers;

use App\Http\Resources\OpenCode\ProjectResource;
use App\Http\Resources\PreferredModelResource;
use App\Services\CodeService;
use Inertia\Inertia;
use Inertia\Response;

class CodeController extends Controller
{
    public function index(CodeService $codeService): Response
    {
        $projectsRaw = $codeService->getProjects();
        $preferredModelsRaw = $codeService->getPreferredModels();
        $modesRaw = $codeService->getModes();

        return Inertia::render(component: 'code/Index', props: [
            'projects' => ProjectResource::collection(resource: $projectsRaw)->resolve(),
            'preferredModels' => PreferredModelResource::collection(resource: $preferredModelsRaw)->resolve(),
            'modes' => $modesRaw,
        ]);
    }
}

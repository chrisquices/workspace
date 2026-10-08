<?php

namespace App\Http\Controllers;

use App\Http\Requests\Agent\SendMessageRequest;
use App\Http\Resources\OpenCode\ProjectResource;
use App\Http\Resources\PreferredModelResource;
use App\Services\AgentService;
use Inertia\Inertia;
use Inertia\Response;

class AgentController extends Controller
{
    public function sendMessage(SendMessageRequest $request): void
    {
        abort(501, 'Message sending is not implemented yet.');
    }

    public function index(AgentService $agentService): Response
    {
        $projectsRaw = $agentService->getProjects();
        $preferredModelsRaw = $agentService->getPreferredModels();
        $modesRaw = $agentService->getModes();

        return Inertia::render(component: 'agent/Index', props: [
            'projects' => ProjectResource::collection(resource: $projectsRaw)->resolve(),
            'preferredModels' => PreferredModelResource::collection(resource: $preferredModelsRaw)->resolve(),
            'modes' => $modesRaw,
        ]);
    }
}

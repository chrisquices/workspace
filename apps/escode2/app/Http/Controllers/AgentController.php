<?php

namespace App\Http\Controllers;

use App\Http\Resources\PreferredModelResource;
use App\Services\AgentService;
use Inertia\Inertia;
use Inertia\Response;

class AgentController extends Controller
{
    public function index(AgentService $agentService): Response
    {
        return Inertia::render(component: 'agent/Index', props: [
            'projects' => [],
            'preferredModels' => PreferredModelResource::collection($agentService->getPreferredModels())->resolve(),
            'modes' => $agentService->getModes(),
        ]);
    }
}

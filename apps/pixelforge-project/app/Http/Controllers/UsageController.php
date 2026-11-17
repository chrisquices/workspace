<?php

namespace App\Http\Controllers;

use App\Http\Requests\Usage\IndexAdminUsageRequest;
use App\Http\Resources\Usage\UserUsageResource;
use App\Services\UsageService;
use Carbon\CarbonImmutable;
use Inertia\Inertia;
use Inertia\Response;

class UsageController extends Controller
{
    public function __construct(private readonly UsageService $usageService) {}

    public function index(): Response
    {
        return Inertia::render(component: 'Usages/IndexUser', props: []);
    }

    public function indexAdmin(IndexAdminUsageRequest $request): Response
    {
        $filters = $request->validated();
        $startDate = CarbonImmutable::parse(time: $filters['startDate'], timezone: 'UTC');
        $endDate = CarbonImmutable::parse(time: $filters['endDate'], timezone: 'UTC');
        $userId = $filters['userId'] !== null ? (int) $filters['userId'] : null;

        $dailyUsageRaw = $this->usageService->getDailyUsage(startDate: $startDate, endDate: $endDate, userId: $userId);
        $usages = UserUsageResource::collection(resource: $dailyUsageRaw)->resolve(request: $request);

        return Inertia::render(component: 'Usages/IndexAdmin', props: [
            'filters' => $filters,
            'usages' => $usages,
        ]);
    }
}

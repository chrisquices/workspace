<?php

namespace App\Http\Controllers;

use App\Helpers\CalendarHelper;
use App\Http\Requests\Calendar\IndexCalendarRequest;
use App\Http\Requests\Calendar\TogglePortfolioInclusionRequest;
use App\Http\Resources\CalendarDayResource;
use App\Http\Resources\PortfolioResource;
use App\Services\CalendarService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class CalendarController extends Controller
{
    public function __construct(private readonly CalendarService $calendarService) {}

    public function index(IndexCalendarRequest $request)
    {
        $user = $request->user();

        $periods = CalendarHelper::generatePeriods();
        $selectedPeriod = $request->filled('period')
            ? collect($periods)->firstWhere('period', $request->input('period'))
            : collect($periods)->firstWhere('isCurrentPeriod', true);

        $daysRaw = $this->calendarService->getDays(userId: $user->id, period: $selectedPeriod['period']);
        $days = CalendarDayResource::collection($daysRaw);

        $portfoliosRaw = $this->calendarService->getPortfolios($user->id);
        $portfolios = PortfolioResource::collection($portfoliosRaw);

        return Inertia::render('calendar/Index', [
            'periods' => $periods,
            'selectedPeriod' => $selectedPeriod,
            'days' => $days,
            'portfolios' => $portfolios,
        ]);
    }

    public function togglePortfolioInclusion(TogglePortfolioInclusionRequest $request): RedirectResponse
    {
        $this->calendarService->togglePortfolioInclusion(userId: $request->user()->id, portfolioUid: $request->validated('portfolioUid'));

        return back();
    }
}

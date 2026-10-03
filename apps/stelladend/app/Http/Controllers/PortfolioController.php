<?php

namespace App\Http\Controllers;

use App\Helpers\PortfolioHoldingHelper;
use App\Http\Requests\Portfolios\ImportPortfolioRequest;
use App\Http\Requests\Portfolios\ShowPortfolioRequest;
use App\Http\Requests\Portfolios\StorePortfolioRequest;
use App\Http\Requests\Portfolios\UpdatePortfolioRequest;
use App\Http\Resources\PortfolioAllocationResource;
use App\Http\Resources\PortfolioHoldingResource;
use App\Http\Resources\PortfolioMetricResource;
use App\Http\Resources\PortfolioResource;
use App\Services\PortfolioHoldingService;
use App\Services\PortfolioMetricService;
use App\Services\PortfolioService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use UnexpectedValueException;

class PortfolioController extends Controller
{
    public function __construct(private readonly PortfolioService $portfolioService, private readonly PortfolioMetricService $portfolioMetricService, private readonly PortfolioHoldingService $portfolioHoldingService) {}

    public function index(Request $request): Response|RedirectResponse
    {
        $defaultPortfolio = $this->portfolioService->getDefaultPortfolio(userId: $request->user()->id);

        if ($defaultPortfolio) {
            $defaultPortfolioId = $defaultPortfolio->uid;

            return to_route('portfolios.show', [
                'portfolio' => $defaultPortfolioId,
            ]);
        }

        return Inertia::render('portfolios/Index');
    }

    public function store(StorePortfolioRequest $request): RedirectResponse
    {
        $portfolioUid = $this->portfolioService->store(userId: $request->user()->id, name: $request->validated('name'), mode: $request->validated('mode'));

        return to_route('portfolios.show', [
            'portfolio' => $portfolioUid,
        ]);
    }

    public function show(ShowPortfolioRequest $request, string $portfolio): Response
    {
        $userId = $request->user()->id;
        $sortBy = $request->string('sortBy', 'security.ticker')->toString();
        $sortDirection = $request->string('sortDirection', 'desc')->toString();

        $params = [
            'sortBy' => $sortBy,
            'sortDirection' => $sortDirection,
        ];

        $portfoliosRaw = $this->portfolioService->getPortfolios(userId: $userId);
        $portfolios = PortfolioResource::collection($portfoliosRaw);

        $selectedPortfolioRaw = $this->portfolioService->getPortfolio(userId: $userId, portfolioUid: $portfolio);
        $selectedPortfolio = PortfolioResource::make($selectedPortfolioRaw);

        $metricsRaw = $this->portfolioMetricService->getPortfolioMetrics(userId: $userId, portfolioUid: $portfolio);
        $metrics = PortfolioMetricResource::make($metricsRaw);

        $holdingsRaw = $this->portfolioHoldingService->getPortfolioHoldings(userId: $userId, portfolioUid: $portfolio);

        if (! is_iterable($holdingsRaw['items'])) {
            throw new UnexpectedValueException('Portfolio holding items must be iterable.');
        }

        $holdingsRaw['items'] = PortfolioHoldingHelper::sort(portfolioHoldings: $holdingsRaw['items'], sortBy: $sortBy, sortDirection: $sortDirection);
        $holdings = PortfolioHoldingResource::make($holdingsRaw);

        $allocationsRaw = $this->portfolioHoldingService->getAllocations(portfolioHoldings: $holdingsRaw);
        $allocations = PortfolioAllocationResource::make($allocationsRaw);

        return Inertia::render('portfolios/Show', [
            'portfolios' => $portfolios,
            'selectedPortfolio' => $selectedPortfolio,
            'metrics' => $metrics,
            'holdings' => $holdings,
            'allocations' => $allocations,
            'params' => $params,
        ]);
    }

    public function update(UpdatePortfolioRequest $request, string $portfolio): RedirectResponse
    {
        $this->portfolioService->update(userId: $request->user()->id, portfolioUid: $portfolio, name: $request->validated('name'), isPublic: $request->boolean('isPublic'), isDefault: $request->boolean('isDefault'));

        return to_route('portfolios.show', [
            'portfolio' => $portfolio,
        ]);
    }

    public function delete(Request $request, string $portfolio): RedirectResponse
    {
        $this->portfolioService->delete(userId: $request->user()->id, portfolioUid: $portfolio);

        return to_route('portfolios.index');
    }

    public function importFromCsv(ImportPortfolioRequest $request, string $portfolio): RedirectResponse
    {
        if ($request->validated('brokerage') === 'schwab') {
            $this->portfolioService->importHoldingsFromSchwab(userId: $request->user()->id, portfolioUid: $portfolio, csvFile: $request->file('file'));
        }

        return back();
    }
}

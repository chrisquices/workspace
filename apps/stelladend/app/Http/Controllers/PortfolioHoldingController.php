<?php

namespace App\Http\Controllers;

use App\Http\Requests\PortfolioHoldings\UpdatePortfolioHoldingsRequest;
use App\Models\Portfolio;
use App\Services\PortfolioHoldingService;
use App\Services\PortfolioService;
use Illuminate\Http\RedirectResponse;

class PortfolioHoldingController extends Controller
{
    public function __construct(private readonly PortfolioHoldingService $portfolioHoldingService, private readonly PortfolioService $portfolioService) {}

    public function update(UpdatePortfolioHoldingsRequest $request, Portfolio $portfolio): RedirectResponse
    {
        $userId = $request->user()->id;
        $portfolioUid = $portfolio->uid;

        $this->portfolioHoldingService->update(userId: $userId, portfolioUid: $portfolioUid, portfolioHoldings: $request->validated('holdings'));
        $this->portfolioService->recalculate(userId: $userId, portfolioUid: $portfolioUid);

        return back()->with('success', 'Holdings updated!');
    }
}

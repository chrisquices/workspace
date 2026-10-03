<?php

namespace App\Http\Controllers;

use App\Http\Requests\Feedback\StoreFeedbackRequest;
use App\Services\FeedbackService;
use Illuminate\Http\RedirectResponse;

class FeedbackController extends Controller
{
    public function __construct(private readonly FeedbackService $feedbackService) {}

    public function store(StoreFeedbackRequest $request): RedirectResponse
    {
        $this->feedbackService->store($request->validated());

        return back()->with('success', 'Thank you for your feedback!');
    }
}

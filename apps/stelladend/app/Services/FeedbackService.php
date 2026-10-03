<?php

namespace App\Services;

use App\Models\Feedback;
use Illuminate\Support\Facades\Auth;

class FeedbackService
{
    public function store(array $feedbackData): Feedback
    {
        return Feedback::create([
            'user_id' => Auth::id(),
            'message' => $feedbackData['message'],
            'source' => $feedbackData['source'],
            'status' => 'pending',
        ]);
    }
}

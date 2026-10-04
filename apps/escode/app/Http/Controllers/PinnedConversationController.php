<?php

namespace App\Http\Controllers;

use App\Http\Requests\PinnedConversation\DeletePinnedConversationRequest;
use App\Http\Requests\PinnedConversation\StorePinnedConversationRequest;
use App\Services\PinnedConversationService;
use Illuminate\Http\RedirectResponse;
use JsonException;
use RuntimeException;

class PinnedConversationController extends Controller
{
    public function __construct(private readonly PinnedConversationService $pinnedConversationService) {}

    public function store(StorePinnedConversationRequest $request): RedirectResponse
    {
        $conversationId = $request->validated(key: 'conversationId');

        try {
            $this->pinnedConversationService->store(conversationId: $conversationId);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            return back()->withErrors(provider: [
                'conversationId' => 'Unable to pin this conversation. Please try again.',
            ]);
        }

        return back();
    }

    public function delete(DeletePinnedConversationRequest $request): RedirectResponse
    {
        $this->pinnedConversationService->delete(conversationId: $request->validated(key: 'conversationId'));

        return back();
    }
}

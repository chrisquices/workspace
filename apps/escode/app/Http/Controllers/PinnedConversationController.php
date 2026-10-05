<?php

namespace App\Http\Controllers;

use App\Http\Requests\PinnedConversation\DeletePinnedConversationRequest;
use App\Http\Requests\PinnedConversation\StorePinnedConversationRequest;
use App\Services\PinnedConversationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use JsonException;
use RuntimeException;

class PinnedConversationController extends Controller
{
    public function __construct(private readonly PinnedConversationService $pinnedConversationService) {}

    public function store(StorePinnedConversationRequest $request): JsonResponse
    {
        $conversationId = $request->validated(key: 'conversationId');

        try {
            $this->pinnedConversationService->store(conversationId: $conversationId);
        } catch (RuntimeException|JsonException $exception) {
            report($exception);

            throw ValidationException::withMessages(messages: [
                'conversationId' => 'Unable to pin this conversation. Please try again.',
            ]);
        }

        return response()->json(data: [
            'conversationId' => $conversationId,
            'isPinned' => true,
        ]);
    }

    public function delete(DeletePinnedConversationRequest $request): JsonResponse
    {
        $conversationId = $request->validated(key: 'conversationId');
        $this->pinnedConversationService->delete(conversationId: $conversationId);

        return response()->json(data: [
            'conversationId' => $conversationId,
            'isPinned' => false,
        ]);
    }
}

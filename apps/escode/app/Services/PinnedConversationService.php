<?php

namespace App\Services;

use App\Integrations\OpenCodeIntegration;
use App\Models\PinnedConversation;
use RuntimeException;

class PinnedConversationService
{
    public function __construct(private readonly OpenCodeIntegration $openCodeIntegration) {}

    public function store(string $conversationId): void
    {
        $conversation = $this->openCodeIntegration->getConversationMetadata(conversationId: $conversationId);

        if (($conversation['id'] ?? null) !== $conversationId) {
            throw new RuntimeException('OpenCode returned a different conversation.');
        }

        PinnedConversation::query()
            ->firstOrCreate([
                'conversation_id' => $conversationId,
            ]);
    }

    public function delete(string $conversationId): void
    {
        PinnedConversation::query()
            ->where('conversation_id', $conversationId)
            ->delete();
    }
}

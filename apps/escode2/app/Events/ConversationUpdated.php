<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

class ConversationUpdated implements ShouldBroadcastNow
{
    public function __construct(public string $conversationId) {}

    /**
     * @return list<Channel>
     */
    public function broadcastOn(): array
    {
        return [
            new Channel("agent.conversations.{$this->conversationId}"),
        ];
    }
}

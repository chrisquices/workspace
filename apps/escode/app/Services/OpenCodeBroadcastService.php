<?php

namespace App\Services;

use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Http;

class OpenCodeBroadcastService
{

    /** @param list<array<string, mixed>> $updates */
    public function send(string $epoch, int $sequence, ?string $conversationId, array $updates): void
    {
        $payload = compact('epoch', 'sequence', 'conversationId', 'updates');

        if (config('nativephp-internal.running')) {

            // Both transports deliver the same event name and payload.
            // Bound the IPC request so a hung bridge cannot strand the SSE listener.
            Http::baseUrl(config('nativephp-internal.api_url'))
                ->withHeaders([
                    'X-NativePHP-Secret' => config('nativephp-internal.secret'),
                ])
                ->connectTimeout(2)->timeout(3)
                ->post('broadcast', [
                    'event' => 'opencode.updated',
                    'payload' => $payload,
                ])->throw();

            return;
        }

        $channel = $conversationId === null ? 'opencode.control' : 'opencode.session.'.$conversationId;
        Broadcast::connection('reverb')->broadcast(['private-'.$channel], 'opencode.updated', $payload);
    }
}

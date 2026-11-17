<?php

namespace App\Integrations;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use InvalidArgumentException;
use JsonException;
use LogicException;

class PixelforgeWebhookIntegration
{

    /**
     * Pass the unmodified request body and Pixelforge-Signature header.
     * The caller must durably deduplicate by event id and never regress terminal
     * generation states. Verify and enqueue before acknowledging within 10 seconds.
     *
     * @return array<string, mixed>
     */
    public function verifyAndParse(string $rawBody, string $signature): array
    {
        $secret = config('esbelle.pixelforge.webhook_secret');

        if (! is_string($secret) || trim($secret) === '') {
            throw new LogicException('Configure PIXELFORGE_WEBHOOK_SECRET before receiving webhooks.');
        }

        if (! preg_match('/\At=([0-9]{1,11}),\s*v1=([a-fA-F0-9]{64})\z/', trim($signature), $matches)) {
            throw new InvalidArgumentException('Invalid Pixelforge signature.');
        }

        $timestamp = (int) $matches[1];
        $expected = hash_hmac('sha256', $matches[1].'.'.$rawBody, $secret);

        if (abs(time() - $timestamp) > 300 || ! hash_equals($expected, strtolower($matches[2]))) {
            throw new InvalidArgumentException('Invalid Pixelforge signature.');
        }

        try {
            $event = json_decode($rawBody, true, 64, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new InvalidArgumentException('Invalid Pixelforge event JSON.');
        }

        if (! is_array($event) || Validator::make($event, [
            'id' => ['required', 'string', 'regex:/\Aevt_[a-zA-Z0-9]+\z/'],
            'object' => ['required', Rule::in(['event'])],
            'type' => ['required', Rule::in(['ping', 'generation.processing', 'generation.succeeded', 'generation.failed'])],
            'created_at' => ['required', 'string', 'date'],
        ])->fails()) {
            throw new InvalidArgumentException('Invalid Pixelforge event envelope.');
        }

        if ($event['type'] !== 'ping') {
            $generation = $event['data']['object'] ?? null;
            $status = substr($event['type'], strlen('generation.'));

            if (! is_array($generation) || Validator::make($generation, [
                'id' => ['required', 'string', 'regex:/\Agen_[a-zA-Z0-9]+\z/'],
                'object' => ['required', Rule::in(['generation'])],
                'status' => ['required', Rule::in([$status])],
            ])->fails()) {
                throw new InvalidArgumentException('Invalid Pixelforge generation event.');
            }
        }

        return $event;
    }
}

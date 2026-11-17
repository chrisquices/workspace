<?php

namespace App\Services;

use App\Exceptions\PixelforgeApiException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use LogicException;
use Throwable;

class PixelforgeApiService
{
    /**
     * Persist the key before calling; reuse the same key and payload after a timeout.
     * A replay can return a generation that has already completed.
     *
     * @param  list<string>  $referenceImages  Public HTTP(S) URLs, not uploaded files.
     * @param  array<string, string>  $metadata
     * @return array<string, mixed>
     */
    public function createGeneration(string $idempotencyKey, string $prompt, string $size = '1024x1024', string $quality = 'medium', array $referenceImages = [], array $metadata = []): array
    {
        Validator::make(compact('idempotencyKey', 'prompt', 'size', 'quality', 'referenceImages', 'metadata'), [
            'idempotencyKey' => ['required', 'string', 'max:255', 'not_regex:/[\x00-\x1F\x7F]/'],
            'prompt' => ['required', 'string', 'max:4000'],
            'size' => ['required', Rule::in(config('pixelforge.sizes'))],
            'quality' => ['required', Rule::in(config('pixelforge.qualities'))],
            'referenceImages' => ['array', 'list', 'max:4'],
            'referenceImages.*' => ['required', 'string', 'url:http,https'],
            'metadata' => ['array', 'max:20'],
            'metadata.*' => ['present', 'string', 'max:500'],
        ])->validate();

        return $this->request('POST', 'generations', 'generation', [
            'prompt' => $prompt,
            'size' => $size,
            'quality' => $quality,
            'reference_images' => $referenceImages,
            'metadata' => (object) $metadata,
        ], $idempotencyKey);
    }

    /** @return array<string, mixed> */
    public function getGeneration(string $id): array
    {
        Validator::make([
            'id' => $id,
        ], [
            'id' => ['required', 'regex:/\Agen_[a-zA-Z0-9]+\z/'],
        ])->validate();

        return $this->request('GET', 'generations/'.rawurlencode($id), 'generation');
    }

    /**
     * Pass next_cursor back as cursor while has_more is true.
     *
     * @return array<string, mixed>
     */
    public function listGenerations(int $limit = 20, ?string $status = null, ?string $cursor = null): array
    {
        Validator::make(compact('limit', 'status', 'cursor'), [
            'limit' => ['integer', 'between:1,100'],
            'status' => ['nullable', Rule::in(config('pixelforge.statuses'))],
            'cursor' => ['nullable', 'string'],
        ])->validate();

        return $this->request('GET', 'generations', 'list', array_filter(compact('limit', 'status', 'cursor'), static fn (mixed $value): bool => $value !== null));
    }

    /** @return array<string, mixed> */
    public function getPricing(): array
    {
        $pricing = $this->request('GET', 'pricing', 'pricing', authenticated: false);
        $rules = [
            'currency' => ['required', Rule::in(['usd'])],
            'unit' => ['required', Rule::in(['per_1m_tokens'])],
            'rates' => ['required', 'array'],
            'tokens' => ['required', 'array'],
            'tokens.characters_per_text_token' => ['required', 'integer:strict', 'min:1'],
            'tokens.per_reference_image' => ['required', 'integer:strict', 'min:0'],
            'tokens.text_token_variance' => ['required', 'numeric', 'between:0,1'],
            'tokens.output' => ['required', 'array'],
            'tokens.reasoning' => ['required', 'array'],
        ];

        foreach (config('pixelforge.tokenTypes') as $tokenType) {
            $rules['rates.'.$tokenType] = ['required', 'string', 'regex:/\A[0-9]+(?:\.[0-9]+)?\z/'];
        }

        foreach (config('pixelforge.qualities') as $quality) {
            $rules['tokens.output.'.$quality] = ['required', 'array'];
            $rules['tokens.reasoning.'.$quality] = ['required', 'array'];
            $rules['tokens.reasoning.'.$quality.'.min'] = ['required', 'integer:strict', 'min:0'];
            $rules['tokens.reasoning.'.$quality.'.max'] = ['required', 'integer:strict', 'min:0', 'gte:tokens.reasoning.'.$quality.'.min'];

            foreach (config('pixelforge.sizes') as $size) {
                $rules['tokens.output.'.$quality.'.'.$size] = ['required', 'integer:strict', 'min:0'];
            }
        }

        if (Validator::make($pricing, $rules)->fails()) {
            throw new PixelforgeApiException('invalid_response', retryable: true);
        }

        return $pricing;
    }

    /**
     * At most three attempts. Long Retry-After delays are returned to the caller
     * through PixelforgeApiException so a queue can release the job instead of blocking.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function request(string $method, string $path, string $object, array $data = [], ?string $idempotencyKey = null, bool $authenticated = true): array
    {
        $baseUrl = rtrim((string) config('esbelle.pixelforge.base_url'), '/');
        $version = (string) config('esbelle.pixelforge.api_version');

        if (! filter_var($baseUrl, FILTER_VALIDATE_URL)
            || parse_url($baseUrl, PHP_URL_SCHEME) !== 'https'
            || parse_url($baseUrl, PHP_URL_USER) !== null
            || parse_url($baseUrl, PHP_URL_PASS) !== null
            || parse_url($baseUrl, PHP_URL_QUERY) !== null
            || parse_url($baseUrl, PHP_URL_FRAGMENT) !== null
            || ! preg_match('/\Av[0-9]+\z/', $version)) {
            throw new LogicException('Configure a valid HTTPS Pixelforge base URL and API version.');
        }

        $mayHaveBeenAccepted = false;
        $request = Http::baseUrl($baseUrl.'/'.$version)
            ->acceptJson()
            ->asJson()
            ->withoutRedirecting()
            ->connectTimeout(3)
            ->timeout(15)
            ->retry(times: 3, sleepMilliseconds: function (int $attempt, Throwable $exception): int {
                $retryAfter = $exception instanceof RequestException
                    ? PixelforgeApiException::fromResponse($exception->response)->retryAfter : null;

                return max(250, ($retryAfter ?? 0) * 1000) * (2 ** ($attempt - 1));
            }, when: function (?Throwable $exception) use (&$mayHaveBeenAccepted, $method): bool {
                if ($exception instanceof ConnectionException) {
                    $mayHaveBeenAccepted = $method === 'POST';

                    return true;
                }

                if (! $exception instanceof RequestException) {
                    return false;
                }

                $failure = PixelforgeApiException::fromResponse($exception->response);
                if ($method === 'POST' && $exception->response->serverError() && $failure->errorCode !== 'overloaded') {
                    $mayHaveBeenAccepted = true;
                }

                return $failure->retryable && ($failure->retryAfter ?? 0) <= 5;
            }, throw: false, );

        if ($authenticated) {
            $key = config('esbelle.pixelforge.api_key');

            if (! is_string($key) || trim($key) === '' || preg_match('/[\x00-\x20\x7F]/', $key)) {
                throw new LogicException('Configure PIXELFORGE_API_KEY before calling authenticated endpoints.');
            }

            $request->withToken($key);
        }

        if ($idempotencyKey !== null) {
            $request->withHeaders([
                'Idempotency-Key' => $idempotencyKey,
            ]);
        }

        try {
            $response = $request->send($method, $path, [
                $method === 'GET' ? 'query' : 'json' => $data,
            ]);
        } catch (ConnectionException) {
            throw new PixelforgeApiException('connection_failed', retryable: true, mayHaveBeenAccepted: $method === 'POST');
        }

        if ($response->status() !== ($method === 'POST' ? 202 : 200)) {
            throw PixelforgeApiException::fromResponse($response, $mayHaveBeenAccepted);
        }

        $body = $response->json();

        if (! is_array($body) || ($body['object'] ?? null) !== $object) {
            throw new PixelforgeApiException('invalid_response', $response->status(), retryable: true, mayHaveBeenAccepted: $method === 'POST');
        }

        return $body;
    }
}

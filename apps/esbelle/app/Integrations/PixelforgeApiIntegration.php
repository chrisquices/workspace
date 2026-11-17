<?php

namespace App\Integrations;

use Carbon\CarbonImmutable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use InvalidArgumentException;
use LogicException;
use Throwable;

class PixelforgeApiIntegration
{
    public const SIZES = ['1024x1024', '1536x1024', '1024x1536'];

    public const QUALITIES = ['low', 'medium', 'high'];

    public const STATUSES = ['queued', 'processing', 'succeeded', 'failed'];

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
            'size' => ['required', Rule::in(self::SIZES)],
            'quality' => ['required', Rule::in(self::QUALITIES)],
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
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'cursor' => ['nullable', 'string'],
        ])->validate();

        return $this->request('GET', 'generations', 'list', array_filter(compact('limit', 'status', 'cursor'), static fn (mixed $value): bool => $value !== null));
    }

    /** @return array<string, mixed> */
    public function getPricing(): array
    {
        return $this->request('GET', 'pricing', 'pricing', authenticated: false);
    }

    /**
     * Dates are inclusive UTC dates. Omitting dates uses the provider's defaults.
     *
     * @return array<string, mixed>
     */
    public function getUsage(?string $startDate = null, ?string $endDate = null): array
    {
        Validator::make(compact('startDate', 'endDate'), [
            'startDate' => ['nullable', 'date_format:Y-m-d'],
            'endDate' => ['nullable', 'date_format:Y-m-d'],
        ])->validate();

        if ($startDate !== null && $endDate !== null) {
            $days = CarbonImmutable::parse($startDate, 'UTC')->diffInDays(CarbonImmutable::parse($endDate, 'UTC'), false);

            if ($days < 0 || $days > 91) {
                throw new InvalidArgumentException('Usage dates must be ordered and cover at most 92 days inclusive.');
            }
        }

        return $this->request('GET', 'usage', 'usage', array_filter([
            'start_date' => $startDate,
            'end_date' => $endDate,
        ], static fn (?string $value): bool => $value !== null));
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

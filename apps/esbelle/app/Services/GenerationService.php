<?php

namespace App\Services;

use App\Exceptions\PixelforgeApiException;
use App\Helpers\GenerationHelper;
use App\Jobs\SubmitGenerationJob;
use App\Models\Generation;
use App\Models\WebhookEvent;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use LogicException;
use Throwable;

class GenerationService
{
    private const REJECTION_CODES = ['invalid_api_key', 'validation_failed', 'content_policy_violation', 'not_found', 'rate_limit_exceeded', 'concurrency_limit_exceeded', 'daily_limit_exceeded', 'overloaded', 'configuration_error'];

    public function __construct(private readonly PixelforgeApiService $pixelforge) {}

    public function getGenerations(int $userId, ?string $search = null, string $sortBy = 'created_at', string $sortDirection = 'desc'): Collection
    {
        $generations = Generation::query()
            ->where('user_id', $userId);

        if ($search !== null && $search !== '') {
            $generations->whereLike('prompt', '%'.$search.'%');
        }

        $sortColumn = match ($sortBy) {
            'prompt' => 'prompt',
            default => 'created_at',
        };

        return $generations
            ->orderBy($sortColumn, $sortDirection === 'asc' ? 'asc' : 'desc')
            ->orderByDesc('id')
            ->get();
    }

    public function estimateGeneration(string $prompt, string $size, string $quality, int $referenceImageCount): array
    {
        $pricingCacheKey = 'pixelforge.pricing.'.hash('sha256', config('pixelforge.api.base_url').'/'.config('pixelforge.api.version'));

        $pricingRaw = Cache::remember($pricingCacheKey, 300, function (): array {
            $pricingRaw = $this->pixelforge->getPricing();

            return $pricingRaw;
        });

        $estimate = GenerationHelper::estimate($pricingRaw, $prompt, $size, $quality, $referenceImageCount);

        $currency = $estimate['currency'];
        $minPriceUsd = (string) BigDecimal::of($estimate['minCostUsd'])->multipliedBy(config('esbelle.pricing.price_multiplier'));
        $maxPriceUsd = (string) BigDecimal::of($estimate['maxCostUsd'])->multipliedBy(config('esbelle.pricing.price_multiplier'));

        return [
            'currency' => $currency,
            'minPriceUsd' => $minPriceUsd,
            'maxPriceUsd' => $maxPriceUsd,
        ];
    }

    public function storeGeneration(int $userId, string $submissionKey, string $prompt, string $size, string $quality, array $referenceImages = []): void
    {
        $generation = Generation::query()
            ->where('uuid', $submissionKey)
            ->first();

        if ($generation !== null) {
            if ($generation->user_id !== $userId) {
                throw ValidationException::withMessages([
                    'submissionKey' => 'We couldn’t submit your request. Please refresh the page and try again.',
                ]);
            }

            $this->queueSubmission($generation->id);

            return;
        }

        $key = config('pixelforge.api.key');
        if (! is_string($key) || trim($key) === '') {
            throw ValidationException::withMessages([
                'submissionKey' => 'Image generation is temporarily unavailable. Please try again later.',
            ]);
        }

        $pricingRaw = $this->pixelforge->getPricing();
        $estimate = GenerationHelper::estimate($pricingRaw, $prompt, $size, $quality, count($referenceImages));
        $amount = (string) BigDecimal::of($estimate['maxCostUsd'])->multipliedBy(config('esbelle.pricing.price_multiplier'));
        $paths = [];
        $urls = [];
        $directory = 'generation-references/'.$userId.'/'.Str::uuid();

        try {
            foreach ($referenceImages as $referenceImage) {
                $path = $referenceImage->store($directory, 'public');
                if ($path === false) {
                    throw new LogicException('Unable to store a reference image.');
                }
                $paths[] = $path;
                $urls[] = Storage::disk('public')->url($path);
            }
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($paths);
            report($exception);
            throw ValidationException::withMessages([
                'referenceImages' => 'We couldn’t upload your reference images. Please try again.',
            ]);
        }

        try {
            $generation = Generation::query()
                ->create([
                    'uuid' => $submissionKey,
                    'user_id' => $userId,
                    'status' => 'pending',
                    'prompt' => $prompt,
                    'size' => $size,
                    'quality' => $quality,
                    'reference_images' => $urls,
                    'pricing_snapshot' => [
                        'pricing' => $pricingRaw,
                        'price_multiplier' => config('esbelle.pricing.price_multiplier'),
                    ],
                    'estimated_cost' => $amount,
                ]);
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($paths);
            if (! $exception instanceof UniqueConstraintViolationException) {
                throw $exception;
            }

            $generation = Generation::query()
                ->where('uuid', $submissionKey)
                ->where('user_id', $userId)
                ->first();
            if ($generation === null) {
                throw ValidationException::withMessages([
                    'submissionKey' => 'We couldn’t submit your request. Please copy your prompt, refresh the page, and try again.',
                ]);
            }
        }

        $this->queueSubmission($generation->id);

    }

    public function deleteGeneration(int $userId, string $uuid): void
    {
        DB::transaction(function () use ($userId, $uuid): void {
            $generation = Generation::query()
                ->where('user_id', $userId)
                ->where('uuid', $uuid)
                ->lockForUpdate()
                ->firstOrFail();

            WebhookEvent::query()
                ->where('generation_id', $generation->id)
                ->delete();

            $generation->delete();
        });
    }

    public function submitGeneration(int $generationId): void
    {
        $submission = DB::transaction(function () use ($generationId): ?array {
            $generation = Generation::query()
                ->lockForUpdate()
                ->find($generationId);
            if ($generation === null || $generation->status !== 'pending' || $generation->provider_generation_id !== null) {
                return null;
            }

            $wasUncertain = $generation->error_code === 'submission_uncertain';

            // Persist before network I/O so an interrupted request is not mistaken for a rejection.
            $generation->update([
                'error_code' => 'submission_uncertain',
                'error_message' => 'Waiting to confirm your image request.',
            ]);

            $uuid = $generation->uuid;
            $prompt = $generation->prompt;
            $size = $generation->size;
            $quality = $generation->quality;
            $referenceImages = $generation->reference_images;

            return [
                'uuid' => $uuid,
                'prompt' => $prompt,
                'size' => $size,
                'quality' => $quality,
                'referenceImages' => $referenceImages,
                'wasUncertain' => $wasUncertain,
            ];
        });

        if ($submission === null) {
            return;
        }

        try {
            $generationRaw = $this->pixelforge->createGeneration(idempotencyKey: $submission['uuid'], prompt: $submission['prompt'], size: $submission['size'], quality: $submission['quality'], referenceImages: $submission['referenceImages'], metadata: [
                'generation_uuid' => $submission['uuid'],
            ]);
        } catch (Throwable $exception) {
            $code = $exception instanceof PixelforgeApiException ? $exception->errorCode : 'configuration_error';
            $definitive = ! $submission['wasUncertain']
                && (($exception instanceof PixelforgeApiException && ! $exception->mayHaveBeenAccepted && in_array($code, self::REJECTION_CODES, true))
                    || $exception instanceof LogicException || $exception instanceof ValidationException);

            if ($definitive) {
                Generation::query()
                    ->whereKey($generationId)
                    ->where('status', 'pending')
                    ->whereNull('provider_generation_id')
                    ->update([
                        'error_code' => $code,
                        'error_message' => 'Your image request could not be submitted.',
                    ]);
            }

            throw $exception;
        }

        if (Validator::make($generationRaw, [
            'id' => ['required', 'string', 'regex:/\Agen_[a-zA-Z0-9]+\z/'],
            'status' => ['required', Rule::in(config('pixelforge.statuses'))],
            'rates' => ['required', 'array'],
            'created_at' => ['required', 'date'],
            'started_at' => ['nullable', 'date'],
            'completed_at' => ['nullable', 'date'],
            'metadata.generation_uuid' => ['required', Rule::in([$submission['uuid']])],
        ])->fails()) {
            throw new PixelforgeApiException('invalid_response', retryable: true, mayHaveBeenAccepted: true);
        }

        DB::transaction(function () use ($generationId, $generationRaw): void {
            $generation = Generation::query()
                ->lockForUpdate()
                ->find($generationId);
            if ($generation === null || in_array($generation->status, ['succeeded', 'failed'], true)) {
                return;
            }

            $changes = [
                'provider_generation_id' => $generationRaw['id'],
                'provider_rates' => $generationRaw['rates'],
                'provider_created_at' => $generationRaw['created_at'],
                'started_at' => $generationRaw['started_at'] ?? null,
                'error_code' => null,
                'error_message' => null,
            ];

            if ($generationRaw['status'] === 'failed') {
                $generation->update(array_replace($changes, [
                    'status' => 'failed',
                    'provider_cost' => '0',
                    'actual_cost' => '0',
                    'completed_at' => $generationRaw['completed_at'] ?? now(),
                    'error_code' => 'generation_failed',
                    'error_message' => 'We couldn’t generate this image. You weren’t charged.',
                ]));

                return;
            }

            // Successful replays await the separate completion and cost-recording workflow.
            $status = $generationRaw['status'] === 'queued' && $generation->status !== 'processing' ? 'queued' : 'processing';
            $generation->update($changes + [
                'status' => $status,
            ]);
        });
    }

    /** @param array<string, mixed> $event */
    public function handleGenerationWebhook(array $event): void
    {
        DB::transaction(function () use ($event): void {
            $inserted = WebhookEvent::query()->insertOrIgnore([
                'provider_event_id' => $event['id'],
                'type' => $event['type'],
                'payload' => json_encode($event, JSON_THROW_ON_ERROR),
                'occurred_at' => $event['created_at'],
            ]);

            if ($inserted === 0) {
                return;
            }

            $generation = null;

            if ($event['type'] !== 'ping') {
                $webhookGeneration = $event['data']['object'];
                $generation = Generation::query()
                    ->where('provider_generation_id', $webhookGeneration['id'])
                    ->lockForUpdate()
                    ->first();

                $submissionKey = $webhookGeneration['metadata']['generation_uuid'] ?? null;
                if ($generation === null && $submissionKey !== null) {
                    $generation = Generation::query()
                        ->where('uuid', $submissionKey)
                        ->whereNull('provider_generation_id')
                        ->lockForUpdate()
                        ->first();
                }

                if ($generation !== null && ! in_array($generation->status, ['succeeded', 'failed'], true)) {
                    $changes = [
                        'provider_generation_id' => $webhookGeneration['id'],
                        'provider_rates' => $webhookGeneration['rates'],
                        'provider_created_at' => $webhookGeneration['created_at'],
                        'started_at' => $webhookGeneration['started_at'] ?? null,
                        'status' => $webhookGeneration['status'],
                        'error_code' => null,
                        'error_message' => null,
                    ];

                    if ($webhookGeneration['status'] === 'succeeded') {
                        $usage = $webhookGeneration['usage'];
                        $providerCost = GenerationHelper::calculateCost($usage, $webhookGeneration['rates']);
                        $actualCost = (string) BigDecimal::of($providerCost)->multipliedBy($generation->pricing_snapshot['price_multiplier']);

                        $changes += [
                            'input_text_tokens' => $usage['input_text_tokens'],
                            'input_image_tokens' => $usage['input_image_tokens'],
                            'output_tokens' => $usage['output_tokens'],
                            'reasoning_tokens' => $usage['reasoning_tokens'],
                            'provider_cost' => $providerCost,
                            'actual_cost' => $actualCost,
                            'image_url' => $webhookGeneration['image_url'],
                            'image_url_expires_at' => $webhookGeneration['image_url_expires_at'],
                            'completed_at' => $webhookGeneration['completed_at'],
                        ];
                    }

                    if ($webhookGeneration['status'] === 'failed') {
                        $changes = array_replace($changes, [
                            'provider_cost' => '0',
                            'actual_cost' => '0',
                            'completed_at' => $webhookGeneration['completed_at'],
                            'error_code' => $webhookGeneration['error']['code'],
                            'error_message' => 'We couldn’t generate this image. You weren’t charged.',
                        ]);
                    }

                    $generation->update($changes);
                }
            }

            WebhookEvent::query()
                ->where('provider_event_id', $event['id'])
                ->update([
                    'generation_id' => $generation?->id,
                    'processed_at' => now(),
                ]);
        });
    }

    private function queueSubmission(int $generationId): void
    {
        if (! Generation::query()
            ->whereKey($generationId)
            ->where('status', 'pending')
            ->whereNull('provider_generation_id')
            ->exists()) {
            return;
        }

        try {
            SubmitGenerationJob::dispatch($generationId, $this)->afterCommit();
        } catch (Throwable $exception) {
            report($exception);
            throw ValidationException::withMessages([
                'submissionKey' => 'We couldn’t queue your image. Please try again.',
            ]);
        }
    }

    public function handleSubmissionFailure(int $generationId): void
    {
        DB::transaction(function () use ($generationId): void {
            $generation = Generation::query()
                ->lockForUpdate()
                ->find($generationId);
            if ($generation === null || $generation->status !== 'pending' || $generation->provider_generation_id !== null) {
                return;
            }
            if ($generation->error_code !== null && ! in_array($generation->error_code, self::REJECTION_CODES, true)) {
                return;
            }

            $message = match ($generation->error_code) {
                'content_policy_violation' => 'This prompt could not be accepted. Please try a different description.',
                'daily_limit_exceeded' => 'Image generation has reached its daily limit. Please try again tomorrow.',
                default => 'Your image request could not be submitted. Please try again.',
            };

            $generation->update([
                'status' => 'failed',
                'provider_cost' => '0',
                'actual_cost' => '0',
                'completed_at' => now(),
                'error_code' => $generation->error_code ?? 'submission_failed',
                'error_message' => $message,
            ]);
        });
    }
}

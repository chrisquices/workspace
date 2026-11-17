<?php

namespace App\Services;

use App\Integrations\PixelforgeApiException;
use App\Integrations\PixelforgeApiIntegration;
use App\Jobs\SubmitGenerationJob;
use App\Models\Generation;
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
    private const PRICE_MULTIPLIER = '1.25';

    private const REJECTION_CODES = ['invalid_api_key', 'validation_failed', 'content_policy_violation', 'not_found', 'rate_limit_exceeded', 'concurrency_limit_exceeded', 'daily_limit_exceeded', 'overloaded', 'configuration_error'];

    public function __construct(private readonly PixelforgeApiIntegration $pixelforge, private readonly PixelforgePricingService $pricingService, private readonly CreditService $creditService) {}

    /** @return array{currency: string, min_price_usd: string, max_price_usd: string} */
    public function estimateGeneration(string $prompt, string $size, string $quality, int $referenceImageCount): array
    {
        $cacheKey = 'pixelforge.pricing.'.hash('sha256', config('esbelle.pixelforge.base_url').'/'.config('esbelle.pixelforge.api_version'));
        $pricing = Cache::remember($cacheKey, 300, fn (): array => $this->pixelforge->getPricing());
        $estimate = $this->pricingService->estimate($pricing, $prompt, $size, $quality, $referenceImageCount);

        return [
            'currency' => $estimate['currency'],
            'min_price_usd' => (string) BigDecimal::of($estimate['min_cost_usd'])->multipliedBy(self::PRICE_MULTIPLIER),
            'max_price_usd' => (string) BigDecimal::of($estimate['max_cost_usd'])->multipliedBy(self::PRICE_MULTIPLIER),
        ];
    }

    /**
     * A submission key identifies the first local request. New input uses a new key.
     *
     * @param  list<UploadedFile>  $referenceImages
     */
    public function storeGeneration(int $userId, string $submissionKey, string $prompt, string $size, string $quality, array $referenceImages = []): void
    {
        $generation = Generation::query()
            ->where('uuid', $submissionKey)
            ->first();
        if ($generation !== null) {
            if ($generation->user_id !== $userId) {
                throw ValidationException::withMessages([
                    'submission_key' => 'Please submit this image again with a new submission key.',
                ]);
            }
            $this->queueSubmission($generation->id);

            return;
        }

        $key = config('esbelle.pixelforge.api_key');
        if (! is_string($key) || trim($key) === '') {
            throw ValidationException::withMessages([
                'submission_key' => 'Image generation is temporarily unavailable. Please try again later.',
            ]);
        }

        $pricing = $this->pixelforge->getPricing();
        $estimate = $this->pricingService->estimate($pricing, $prompt, $size, $quality, count($referenceImages));
        $amount = (string) BigDecimal::of($estimate['max_cost_usd'])->multipliedBy(self::PRICE_MULTIPLIER);
        $references = $this->storeReferenceImages($userId, $referenceImages);

        try {
            $generation = DB::transaction(function () use ($userId, $submissionKey, $prompt, $size, $quality, $pricing, $amount, $references): Generation {
                $generation = Generation::query()
                    ->create([
                        'uuid' => $submissionKey,
                        'user_id' => $userId,
                        'status' => 'pending',
                        'prompt' => $prompt,
                        'size' => $size,
                        'quality' => $quality,
                        'reference_images' => $references['urls'],
                        'pricing_snapshot' => [
                            'pricing' => $pricing,
                            'price_multiplier' => self::PRICE_MULTIPLIER,
                        ],
                        'estimated_cost' => $amount,
                    ]);
                $this->creditService->reserveForGeneration($userId, $generation->id, $amount);

                return $generation;
            });
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($references['paths']);
            if (! $exception instanceof UniqueConstraintViolationException) {
                throw $exception;
            }

            $generation = Generation::query()
                ->where('uuid', $submissionKey)
                ->where('user_id', $userId)
                ->first();
            if ($generation === null) {
                throw ValidationException::withMessages([
                    'submission_key' => 'Please submit this image again with a new submission key.',
                ]);
            }
        }

        $this->queueSubmission($generation->id);

    }

    public function submitGeneration(int $generationId): void
    {
        $submission = DB::transaction(function () use ($generationId): ?array {
            $generation = Generation::query()
                ->lockForUpdate()
                ->findOrFail($generationId);
            if ($generation->status !== 'pending' || $generation->provider_generation_id !== null) {
                return null;
            }

            $wasUncertain = $generation->error_code === 'submission_uncertain';

            // Persist before network I/O so a killed worker cannot release an uncertain hold.
            $generation->update([
                'error_code' => 'submission_uncertain',
                'error_message' => 'Waiting to confirm your image request.',
            ]);

            return [
                'uuid' => $generation->uuid,
                'prompt' => $generation->prompt,
                'size' => $generation->size,
                'quality' => $generation->quality,
                'reference_images' => $generation->reference_images,
                'was_uncertain' => $wasUncertain,
            ];
        });

        if ($submission === null) {
            return;
        }

        try {
            $generationRaw = $this->pixelforge->createGeneration(idempotencyKey: $submission['uuid'], prompt: $submission['prompt'], size: $submission['size'], quality: $submission['quality'], referenceImages: $submission['reference_images'], metadata: [
                'generation_uuid' => $submission['uuid'],
            ]);
        } catch (Throwable $exception) {
            $code = $exception instanceof PixelforgeApiException ? $exception->errorCode : 'configuration_error';
            $definitive = ! $submission['was_uncertain']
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
            'status' => ['required', Rule::in(PixelforgeApiIntegration::STATUSES)],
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
                ->findOrFail($generationId);
            if (in_array($generation->status, ['succeeded', 'failed'], true)) {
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
                    'error_message' => 'We couldn’t generate this image. Your credits were released.',
                ]));
                $this->creditService->releaseForGeneration($generation->user_id, $generationId);

                return;
            }

            // Successful replays await the separate completion and settlement workflow.
            $status = $generationRaw['status'] === 'queued' && $generation->status !== 'processing' ? 'queued' : 'processing';
            $generation->update($changes + [
                'status' => $status,
            ]);
        });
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
            $this->creditService->releaseForGeneration($generation->user_id, $generationId);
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
            SubmitGenerationJob::dispatch($generationId)->afterCommit();
        } catch (Throwable $exception) {
            report($exception);
            throw ValidationException::withMessages([
                'submission_key' => 'We couldn’t queue your image. Please try again.',
            ]);
        }
    }

    /**
     * @param  list<UploadedFile>  $referenceImages
     * @return array{paths: list<string>, urls: list<string>}
     */
    private function storeReferenceImages(int $userId, array $referenceImages): array
    {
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
                'reference_images' => 'We couldn’t upload your reference images. Please try again.',
            ]);
        }

        return [
            'paths' => $paths,
            'urls' => $urls,
        ];
    }

    /** @return Collection<int, Generation> */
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
}

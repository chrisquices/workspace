<?php

namespace App\Services;

use App\Models\Category;
use App\Models\File;
use App\Models\XAiGeneration;
use App\Models\XAiGenerationFile;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;

class XAiService
{
    private const string BASE_URL = 'https://api.x.ai/v1';

    public static function isGenerating(): bool
    {
        return Cache::has('xai_generating');
    }

    private static function apiKey(): string
    {
        $settings = SettingService::getSettingsByGroup('xai');

        return $settings['api_key'] ?? '';
    }

    private static function request(string $endpoint, string $method = 'GET', array $data = []): mixed
    {
        try {
            $url = self::BASE_URL.$endpoint;

            $apiKey = self::apiKey();

            $logData = $data;
            if (isset($logData['image']['url']) && str_starts_with((string) $logData['image']['url'], 'data:')) {
                $logData['image']['url'] = '[base64 truncated]';
            }

            Log::channel('xai')->info('[XAiService] API request', [
                'method' => 'request()',
                'httpMethod' => $method,
                'url' => $url,
                'headers' => [
                    'Authorization' => 'Bearer '.$apiKey,
                    'Content-Type' => 'application/json',
                ],
                'payload' => $logData,
            ]);

            $client = Http::withToken($apiKey)->withHeaders([
                'Content-Type' => 'application/json',
            ]);

            $response = match ($method) {
                'POST' => $client->post($url, $data),
                default => $client->get($url),
            };

            $result = $response->json();

            Log::channel('xai')->info('[XAiService] API response', [
                'method' => 'request()',
                'status' => $response->status(),
                'body' => $result,
            ]);

            if (! $response->successful()) {
                $message = $result['error']['message'] ?? $result['message'] ?? 'xAI API error';
                throw new RuntimeException("xAI {$response->status()}: {$message}");
            }

            return $result;

        } catch (ConnectionException $e) {
            throw new RuntimeException('xAI connection failed: '.$e->getMessage(), previous: $e);
        }
    }

    /**
     * Downloads a file from a URL, stores it via FileService, and returns the file uid.
     */
    private static function storeFileFromUrl(string $url, int $categoryId, string $name): ?string
    {
        try {
            $response = Http::get($url);

            if (! $response->successful()) {
                throw new RuntimeException("Failed to download file from URL: HTTP {$response->status()}");
            }

            $contentType = $response->header('Content-Type') ?: 'application/octet-stream';
            $mime = explode(';', $contentType)[0];
            $ext = match (true) {
                str_contains($mime, 'jpeg') => 'jpg',
                str_contains($mime, 'png') => 'png',
                str_contains($mime, 'webp') => 'webp',
                str_contains($mime, 'gif') => 'gif',
                str_contains($mime, 'mp4') => 'mp4',
                str_contains($mime, 'webm') => 'webm',
                default => pathinfo(parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION) ?: 'jpg',
            };

            $tempPath = tempnam(sys_get_temp_dir(), 'xai_');
            file_put_contents($tempPath, $response->body());

            try {
                $category = Category::find($categoryId);
                $uploadedFile = new UploadedFile($tempPath, "{$name}.{$ext}", $mime, null, true);
                $result = FileService::uploadFile($uploadedFile, $category->uid);

                return $result['success'] ? $result['uid'] : null;
            } finally {
                @unlink($tempPath);
            }

        } catch (\Throwable $exception) {
            Log::channel('xai')->error('[XAiService] Failed to store file from URL', [
                'method' => 'storeFileFromUrl()',
                'url' => $url,
                'message' => $exception->getMessage(),
            ]);

            return null;
        }
    }

    /**
     * Decodes a base64 data URI, stores it via FileService, and returns the file uid.
     */
    private static function storeFileFromBase64(string $base64, int $categoryId, string $name): ?string
    {
        try {
            if (! preg_match('/^data:([^;]+);base64,(.+)$/s', $base64, $matches)) {
                throw new RuntimeException('Invalid base64 data URI');
            }

            $mime = $matches[1];
            $contents = base64_decode($matches[2]);
            $ext = match (true) {
                str_contains($mime, 'jpeg') => 'jpg',
                str_contains($mime, 'png') => 'png',
                str_contains($mime, 'webp') => 'webp',
                str_contains($mime, 'gif') => 'gif',
                default => 'jpg',
            };

            $tempPath = tempnam(sys_get_temp_dir(), 'xai_');
            file_put_contents($tempPath, $contents);

            try {
                $category = Category::find($categoryId);
                $uploadedFile = new UploadedFile($tempPath, "{$name}.{$ext}", $mime, null, true);
                $result = FileService::uploadFile($uploadedFile, $category->uid);

                return $result['success'] ? $result['uid'] : null;
            } finally {
                @unlink($tempPath);
            }

        } catch (\Throwable $exception) {
            Log::channel('xai')->error('[XAiService] Failed to store file from base64', [
                'method' => 'storeFileFromBase64()',
                'message' => $exception->getMessage(),
            ]);

            return null;
        }
    }

    public static function generateImage(
        int $categoryId,
        string $prompt,
        string $model = 'grok-imagine-image',
        int $n = 1,
        string $resolution = '2k',
        ?string $sourceBase64 = null,
    ): XAiGeneration {
        $generation = XAiGeneration::create([
            'uid' => Str::ulid()->toString(),
            'category_id' => $categoryId,
            'type' => 'image',
            'status' => 'processing',
            'prompt' => $prompt,
            'model' => $model,
            'resolution' => $resolution,
            'n' => $n,
        ]);

        if ($sourceBase64) {
            $fileUid = self::storeFileFromBase64($sourceBase64, $categoryId, "{$generation->uid}-input-1");

            if ($fileUid) {
                $file = File::where('uid', $fileUid)->first();
                XAiGenerationFile::create([
                    'generation_id' => $generation->id,
                    'type' => 'input',
                    'file_id' => $file->id,
                    'order' => 1,
                ]);
            }
        }

        Cache::put('xai_generating', true, now()->addMinutes(5));

        try {
            $isEdit = $sourceBase64 !== null;
            $endpoint = $isEdit ? '/images/edits' : '/images/generations';

            $payload = [
                'model' => $model,
                'prompt' => $prompt,
                'n' => $n,
                'aspect_ratio' => 'auto',
                'resolution' => $resolution,
            ];

            if ($isEdit) {
                $payload['image'] = ['url' => $sourceBase64];
            }

            $result = self::request($endpoint, 'POST', $payload);

            $xaiUrl = $result['data'][0]['url'] ?? null;
            $resultUrl = null;

            if ($xaiUrl) {
                $fileUid = self::storeFileFromUrl($xaiUrl, $categoryId, "{$generation->uid}-output-1");

                if ($fileUid) {
                    $file = File::where('uid', $fileUid)->first();
                    XAiGenerationFile::create([
                        'generation_id' => $generation->id,
                        'type' => 'output',
                        'file_id' => $file->id,
                        'order' => 1,
                    ]);
                    $resultUrl = route('files.stream', $fileUid);
                }
            }

            $generation->update([
                'status' => 'succeeded',
                'result_url' => $resultUrl,
            ]);

        } catch (\Throwable $exception) {
            Log::channel('xai')->error('[XAiService] Image generation failed', [
                'method' => 'generateImage()',
                'prompt' => $prompt,
                'message' => $exception->getMessage(),
            ]);

            $generation->update(['status' => 'failed']);
        } finally {
            Cache::forget('xai_generating');
        }

        return $generation->fresh();
    }

    public static function submitVideoGeneration(
        int $categoryId,
        string $prompt,
        string $model = 'grok-imagine-video',
        string $resolution = '720p',
        int $duration = 5,
        ?string $sourceBase64 = null,
    ): XAiGeneration {
        $generation = XAiGeneration::create([
            'uid' => Str::ulid()->toString(),
            'category_id' => $categoryId,
            'type' => 'video',
            'status' => 'pending',
            'prompt' => $prompt,
            'model' => $model,
            'resolution' => $resolution,
            'duration' => $duration,
        ]);

        if ($sourceBase64) {
            $fileUid = self::storeFileFromBase64($sourceBase64, $categoryId, "{$generation->uid}-input-1");

            if ($fileUid) {
                $file = File::where('uid', $fileUid)->first();
                XAiGenerationFile::create([
                    'generation_id' => $generation->id,
                    'type' => 'input',
                    'file_id' => $file->id,
                    'order' => 1,
                ]);
            }
        }

        Cache::put('xai_generating', true, now()->addHour());

        try {
            $payload = [
                'model' => $model,
                'prompt' => $prompt,
                'resolution' => $resolution,
                'duration' => $duration,
            ];

            if ($sourceBase64) {
                $payload['image'] = ['url' => $sourceBase64];
            }

            $result = self::request('/videos/generations', 'POST', $payload);

            $providerGenerationId = $result['id'] ?? null;

            if (! $providerGenerationId) {
                throw new RuntimeException('No generation ID returned from xAI');
            }

            $generation->update([
                'status' => 'processing',
                'provider_generation_id' => $providerGenerationId,
            ]);

        } catch (\Throwable $exception) {
            Log::channel('xai')->error('[XAiService] Video submission failed', [
                'method' => 'submitVideoGeneration()',
                'prompt' => $prompt,
                'message' => $exception->getMessage(),
            ]);

            $generation->update(['status' => 'failed']);
            Cache::forget('xai_generating');
        }

        return $generation->fresh();
    }

    /**
     * Called by PollXAiVideoJob when the video has succeeded. Stores the video file and returns the local stream URL.
     */
    public static function storeVideoResult(XAiGeneration $generation, string $xaiUrl): ?string
    {
        $order = XAiGenerationFile::where('generation_id', $generation->id)->where('type', 'output')->count() + 1;
        $fileUid = self::storeFileFromUrl($xaiUrl, $generation->category_id, "{$generation->uid}-output-{$order}");

        if (! $fileUid) {
            return null;
        }

        $file = File::where('uid', $fileUid)->first();
        XAiGenerationFile::create([
            'generation_id' => $generation->id,
            'type' => 'output',
            'file_id' => $file->id,
            'order' => 1,
        ]);

        return route('files.stream', $fileUid);
    }

    /**
     * @return array{success: bool, status: string, url?: string}
     */
    public static function pollVideoGeneration(string $providerGenerationId): array
    {
        try {
            $result = self::request("/videos/{$providerGenerationId}");

            return [
                'success' => true,
                'status' => $result['status'] ?? 'processing',
                'url' => $result['video']['url'] ?? null,
            ];

        } catch (\Throwable $exception) {
            Log::channel('xai')->error('[XAiService] Video poll failed', [
                'method' => 'pollVideoGeneration()',
                'providerGenerationId' => $providerGenerationId,
                'message' => $exception->getMessage(),
            ]);

            return ['success' => false, 'status' => 'failed'];
        }
    }
}

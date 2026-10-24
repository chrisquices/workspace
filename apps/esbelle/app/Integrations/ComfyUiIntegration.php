<?php

namespace App\Integrations;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use RuntimeException;

class ComfyUiIntegration
{
    public function submitWorkflow(array $workflow, string $idempotencyKey): Response
    {
        if (trim($idempotencyKey) === '') {
            throw new InvalidArgumentException('A ComfyUI submission idempotency key is required.');
        }

        // Keep the same key for one submission; duplicate keys return an error, not the original job.
        return $this->client()
            ->withHeaders(['Idempotency-Key' => $idempotencyKey])
            ->post('jobs', [
                'workflow' => (object) $workflow,
                'extra_data' => ['api_key_comfy_org' => trim(config()->string('services.comfyui.api_key'))],
            ])
            ->throw();
    }

    public function getJob(string $jobId): Response
    {
        return $this->client()->get('jobs/'.rawurlencode($jobId))->throw();
    }

    public function cancelJob(string $jobId): Response
    {
        return $this->client()->post('jobs/'.rawurlencode($jobId).'/cancel')->throw();
    }

    public function uploadAsset(string $contents, string $filename, string $contentType): Response
    {
        return $this->client()
            ->attach('file', $contents, $filename, ['Content-Type' => $contentType])
            ->post('assets', [
                'file_path' => $filename,
                'content_type' => $contentType,
            ])
            ->throw();
    }

    public function getAsset(string $assetId): Response
    {
        return $this->client()->get('assets/'.rawurlencode($assetId))->throw();
    }

    private function client(): PendingRequest
    {
        $apiKey = trim(config()->string('services.comfyui.api_key'));

        if ($apiKey === '') {
            throw new RuntimeException('The ComfyUI API key is not configured.');
        }

        // Do not automatically retry submissions: a timed-out request may have created a paid job.
        return Http::baseUrl(rtrim(config()->string('services.comfyui.base_url'), '/').'/api/v2')
            ->withToken($apiKey)
            ->acceptJson()
            ->connectTimeout(config()->integer('services.comfyui.connect_timeout'))
            ->timeout(config()->integer('services.comfyui.timeout'));
    }
}

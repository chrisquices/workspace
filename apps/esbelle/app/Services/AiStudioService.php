<?php

namespace App\Services;

use App\Integrations\ComfyUiIntegration;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use JsonException;
use stdClass;

class AiStudioService
{
    public function __construct(private readonly ComfyUiIntegration $comfyUi) {}

    public function inspectWorkflow(UploadedFile $file): array
    {
        $workflow = $this->readWorkflow($file);

        return $this->workflowInputs($workflow);
    }

    public function generate(int $userId, UploadedFile $file, string $prompt, int $promptInput, array $images, string $submissionId): array
    {
        $workflow = $this->readWorkflow($file);
        $inputs = $this->workflowInputs($workflow);
        $target = $inputs['promptInputs'][$promptInput] ?? null;

        if ($target === null) {
            throw ValidationException::withMessages(['prompt_input' => 'Choose the workflow field for your edit instructions.']);
        }

        if (count($images) !== count($inputs['imageInputs'])) {
            throw ValidationException::withMessages(['images' => 'Choose exactly '.count($inputs['imageInputs']).' image(s), one for each workflow image input.']);
        }

        if (trim(config()->string('services.comfyui.api_key')) === '') {
            throw ValidationException::withMessages(['generation' => 'The ComfyUI API key has not been configured on the server.']);
        }

        $workflow[$target['nodeId']]['inputs'][$target['input']] = $prompt;

        // Each run uploads its own images; the file order matches the displayed workflow inputs.
        foreach ($inputs['imageInputs'] as $index => $input) {
            $image = $images[$index];

            try {
                $asset = $this->comfyUi->uploadAsset(contents: $image->getContent(), filename: Str::uuid().'.'.$image->extension(), contentType: $image->getMimeType());
            } catch (ConnectionException|RequestException) {
                throw ValidationException::withMessages(['images' => 'ComfyUI could not accept the images. The edit was not submitted.']);
            }

            $assetId = $asset->json('id');

            if (! is_string($assetId) || ! Str::isUuid($assetId)) {
                throw ValidationException::withMessages(['images' => 'ComfyUI did not return an uploaded image ID. The edit was not submitted.']);
            }

            $workflow[$input['nodeId']]['inputs']['image'] = [
                '__type' => 'core/ASSET',
                'info' => ['id' => $assetId],
            ];
        }

        // Preserve empty input objects when encoding the API graph again.
        foreach ($workflow as &$node) {
            $node['inputs'] = (object) $node['inputs'];
        }
        unset($node);

        try {
            $job = $this->comfyUi->submitWorkflow($workflow, $submissionId);
        } catch (ConnectionException) {
            throw ValidationException::withMessages(['generation' => 'The submission could not be confirmed. Check Comfy Cloud before starting another edit.']);
        } catch (RequestException $exception) {
            $message = match ($exception->response->status()) {
                401, 403 => 'ComfyUI did not authorize this request. Check the server API key and account access.',
                402 => 'ComfyUI requires more credits to run this edit.',
                422 => 'ComfyUI rejected this request. Check the workflow models and node inputs in Comfy Cloud.',
                429 => 'ComfyUI is busy. Please try again later.',
                default => 'The submission could not be confirmed. Check Comfy Cloud before starting another edit.',
            };

            throw ValidationException::withMessages(['generation' => $message]);
        }

        $jobId = $job->json('id');

        if (! is_string($jobId) || ! Str::isUuid($jobId)) {
            throw ValidationException::withMessages(['generation' => 'ComfyUI did not return a job ID. Check Comfy Cloud before starting another edit.']);
        }

        Cache::put($this->jobKey($userId, $jobId), true, now()->addDay());

        return ['id' => $jobId];
    }

    public function getJob(int $userId, string $jobId): array
    {
        abort_unless(Cache::has($this->jobKey($userId, $jobId)), 404, 'This edit is unavailable or has expired.');

        try {
            $job = $this->comfyUi->getJob($jobId)->json();
            $status = $job['status'] ?? null;
            $statuses = ['queued', 'running', 'canceling', 'succeeded', 'failed', 'canceled', 'expired'];
            abort_unless(in_array($status, $statuses, true), 502, 'ComfyUI returned an unknown edit status.');
            $images = [];

            if ($status === 'succeeded') {
                foreach ($job['outputs'] ?? [] as $output) {
                    if (($output['type'] ?? null) !== 'image' || ! is_string($output['id'] ?? null)) {
                        continue;
                    }

                    // Resolve only this job's new outputs to URLs the browser can display without the API key.
                    $asset = $this->comfyUi->getAsset($output['id'])->json();
                    $url = $asset['url'] ?? null;
                    abort_unless(is_string($url) && str_starts_with($url, 'https://'), 502, 'The result is ready, but its image link is unavailable. Try checking again.');
                    $images[] = ['id' => $output['id'], 'url' => $url];
                }
            }
        } catch (ConnectionException|RequestException) {
            abort(502, 'The edit status could not be retrieved from ComfyUI. Try checking again.');
        }

        $error = match ($status) {
            'failed' => 'ComfyUI could not complete the edit. Check that the workflow runs successfully in Comfy Cloud.',
            'canceled' => 'This edit was canceled.',
            'expired' => 'This edit has expired.',
            'succeeded' => $images === [] ? 'The workflow finished without an image output. Use a workflow with a Save Image node.' : null,
            default => null,
        };
        $progress = data_get($job, 'progress.value');

        return [
            'id' => $jobId,
            'status' => $status,
            'progress' => is_numeric($progress) ? max(0, min(1, (float) $progress)) : null,
            'images' => $images,
            'error' => $error,
        ];
    }

    private function readWorkflow(UploadedFile $file): array
    {
        try {
            $graph = json_decode($file->getContent(), flags: JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw ValidationException::withMessages(['workflow' => 'Choose a valid workflow JSON file.']);
        }

        if (! $graph instanceof stdClass || get_object_vars($graph) === []) {
            throw ValidationException::withMessages(['workflow' => 'Export your workflow using File → Export Workflow (API) in ComfyUI.']);
        }

        foreach (get_object_vars($graph) as $node) {
            if (! $node instanceof stdClass || ! is_string($node->class_type ?? null) || ! ($node->inputs ?? null) instanceof stdClass) {
                throw ValidationException::withMessages(['workflow' => 'Use File → Export Workflow (API) in ComfyUI. Regular workflow saves cannot be submitted.']);
            }
        }

        return json_decode($file->getContent(), true, flags: JSON_THROW_ON_ERROR);
    }

    private function workflowInputs(array $workflow): array
    {
        $promptInputs = [];
        $imageInputs = [];

        foreach ($workflow as $nodeId => $node) {
            $title = data_get($node, '_meta.title');
            $label = (is_string($title) ? $title : $node['class_type']).' (#'.$nodeId.')';

            foreach ($node['inputs'] as $name => $value) {
                if (is_string($value) && in_array($name, ['text', 'prompt', 'positive_prompt', 'instructions', 'instruction', 'text_g', 'text_l'], true)) {
                    $promptInputs[] = ['nodeId' => (string) $nodeId, 'input' => $name, 'label' => $label.' · '.$name, 'text' => $value];
                }
            }

            if ($node['class_type'] === 'LoadImage') {
                $imageInputs[] = ['nodeId' => (string) $nodeId, 'label' => $label];
            }
        }

        if ($promptInputs === [] || $imageInputs === []) {
            throw ValidationException::withMessages(['workflow' => 'Choose an API workflow with a text or prompt field and at least one Load Image node.']);
        }

        if (count($imageInputs) > config()->integer('services.comfyui.max_images')) {
            throw ValidationException::withMessages(['workflow' => 'This workflow has more image inputs than AI Studio currently supports.']);
        }

        return ['promptInputs' => $promptInputs, 'imageInputs' => $imageInputs];
    }

    private function jobKey(int $userId, string $jobId): string
    {
        return 'ai-studio:'.$userId.':'.$jobId;
    }
}

<?php

namespace App\Services;

use App\Integrations\OpenCodeIntegration;
use App\Models\PreferredModel;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;

class CodeService
{
    public function __construct(private readonly OpenCodeIntegration $openCodeIntegration) {}

    /** @return array{data: list<array<string, mixed>>} */
    public function getModels(): array
    {
        return $this->openCodeIntegration->getModels();
    }

    /** @return list<array<string, mixed>> */
    public function getProjects(): array
    {
        return $this->openCodeIntegration->getProjects();
    }

    /** @return array<string, mixed> */
    public function getConversationMetadata(string $conversationId): array
    {
        return $this->openCodeIntegration->getConversationMetadata(conversationId: $conversationId);
    }

    /** @return array{data: array<array-key, array<string, mixed>>} */
    public function getConversation(string $conversationId, ?string $cursor = null, int $limit = 50): array
    {
        return $this->openCodeIntegration->getConversation(conversationId: $conversationId, cursor: $cursor, limit: $limit);
    }

    /** @return array<string, mixed> */
    public function getMessage(string $conversationId, string $messageId): array
    {
        return $this->openCodeIntegration->getMessage(conversationId: $conversationId, messageId: $messageId);
    }

    /** @return array{data: array{id: string}} */
    public function newConversation(string $directory): array
    {
        return $this->openCodeIntegration->newConversation(directory: $directory);
    }

    /**
     * @param  array{id: string, providerID: string, variant?: string|null}  $model
     * @param  list<UploadedFile>  $files
     */
    public function sendMessage(string $conversationId, string $id, string $text, array $model, array $files = []): void
    {
        $this->openCodeIntegration->sendMessage(conversationId: $conversationId, id: $id, text: $text, model: $model, files: $this->prepareFiles($files));
    }

    /** @return list<array{id: string, name: string, description: string}> */
    public function getAgents(): array
    {
        return $this->openCodeIntegration->getAgents();
    }

    public function switchAgent(string $conversationId, string $agent): void
    {
        $this->openCodeIntegration->switchAgent(conversationId: $conversationId, agent: $agent);
    }

    public function isConversationActive(string $conversationId): bool
    {
        return $this->openCodeIntegration->isConversationActive($conversationId);
    }

    public function interruptConversation(string $conversationId): bool
    {
        return $this->openCodeIntegration->interruptConversation(conversationId: $conversationId);
    }

    /** @return list<array{id: string, action: string, resources: list<string>, message: string|null}> */
    public function getPermissions(string $conversationId): array
    {
        return $this->openCodeIntegration->getPermissions(conversationId: $conversationId);
    }

    /** @return list<array<string, mixed>> */
    public function getForms(string $conversationId): array
    {
        return $this->openCodeIntegration->getForms(conversationId: $conversationId);
    }

    /** @param array<string, string|int|float|bool|list<string>> $answer */
    public function replyForm(string $conversationId, string $formId, array $answer): void
    {
        $this->openCodeIntegration->replyForm(conversationId: $conversationId, formId: $formId, answer: $answer);
    }

    public function cancelForm(string $conversationId, string $formId): void
    {
        $this->openCodeIntegration->cancelForm(conversationId: $conversationId, formId: $formId);
    }

    public function replyPermission(string $conversationId, string $permissionId, string $decision): void
    {
        $this->openCodeIntegration->replyPermission(conversationId: $conversationId, permissionId: $permissionId, decision: $decision);
    }

    public function renameConversation(string $conversationId, string $title): void
    {
        $this->openCodeIntegration->renameConversation(conversationId: $conversationId, title: $title);
    }

    public function retryMessage(string $conversationId, string $messageId, string $id): void
    {
        $this->openCodeIntegration->retryMessage(conversationId: $conversationId, messageId: $messageId, id: $id);
    }

    /**
     * @param  array{id: string, providerID: string, variant?: string|null}  $model
     * @param  list<UploadedFile>  $files
     */
    public function editMessage(string $conversationId, string $messageId, string $id, string $text, array $model, array $files = []): void
    {
        $this->openCodeIntegration->editMessage(conversationId: $conversationId, messageId: $messageId, id: $id, text: $text, model: $model, files: $this->prepareFiles($files));
    }

    /**
     * @param  list<UploadedFile>  $files
     * @return list<array{uri: string, name: string}>
     */
    private function prepareFiles(array $files): array
    {
        return array_map(function (UploadedFile $file): array {
            $uri = 'file://'.str_replace('%2F', '/', rawurlencode($file->getPathname()));
            $name = $file->getClientOriginalName();

            return [
                'uri' => $uri,
                'name' => $name,
            ];
        }, $files);
    }

    /**
     * @return Collection<int, PreferredModel>
     */
    public function getPreferredModels(): Collection
    {
        $models = collect($this->openCodeIntegration->getModels()['data']);

        return PreferredModel::query()
            ->orderBy('id')
            ->get()
            ->map(function (PreferredModel $preferredModel) use ($models): PreferredModel {
                $metadata = $models->first(function (array $model) use ($preferredModel): bool {
                    return $model['providerID'] === $preferredModel->provider_id && $model['id'] === $preferredModel->model_id;
                });
                $preferredModel->setAttribute('metadata', $metadata);

                return $preferredModel;
            });
    }

    public function getModes(): array
    {
        return [
            [
                'id' => 'plan',
                'name' => 'Plan',
                'description' => 'Plan the work before making changes.',
            ],
            [
                'id' => 'build',
                'name' => 'Build',
                'description' => 'Make changes to the project.',
            ],
            [
                'id' => 'create',
                'name' => 'Create',
                'description' => 'Work with images and video.',
            ],
        ];
    }
}

<?php

namespace App\Services;

use App\Integrations\OpenCodeIntegration;
use App\Models\PinnedConversation;
use App\Models\PreferredModel;
use Illuminate\Database\Eloquent\Collection;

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
        $projects = $this->openCodeIntegration->getProjects();
        $pinnedIds = array_fill_keys(PinnedConversation::query()
            ->pluck('conversation_id')
            ->all(), true);

        foreach ($projects as $projectIndex => $project) {
            foreach ($project['conversations'] as $conversationIndex => $conversation) {
                $projects[$projectIndex]['conversations'][$conversationIndex]['isPinned'] = isset($pinnedIds[$conversation['id']]);
            }
        }

        return $projects;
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

    /** @return array{data: array{id: string}} */
    public function newConversation(string $directory): array
    {
        return $this->openCodeIntegration->newConversation(directory: $directory);
    }

    /** @param array{id: string, providerID: string, variant?: string|null} $model */
    public function sendMessage(string $conversationId, string $id, string $text, array $model): void
    {
        $this->openCodeIntegration->sendMessage(conversationId: $conversationId, id: $id, text: $text, model: $model);
    }

    public function renameConversation(string $conversationId, string $title): void
    {
        $this->openCodeIntegration->renameConversation(conversationId: $conversationId, title: $title);
    }

    public function retryMessage(string $conversationId, string $messageId, string $id): void
    {
        $this->openCodeIntegration->retryMessage(conversationId: $conversationId, messageId: $messageId, id: $id);
    }

    /** @param array{id: string, providerID: string, variant?: string|null} $model */
    public function editMessage(string $conversationId, string $messageId, string $id, string $text, array $model): void
    {
        $this->openCodeIntegration->editMessage(conversationId: $conversationId, messageId: $messageId, id: $id, text: $text, model: $model);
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
}

<?php

namespace App\Services;

use App\Integrations\OpenCodeIntegration;
use App\Models\PreferredModel;
use Illuminate\Database\Eloquent\Collection;

class AgentService
{
    public function __construct(private readonly OpenCodeIntegration $openCodeIntegration) {}

    /** @return list<array<string, mixed>> */
    public function getProjects(): array
    {
        return $this->openCodeIntegration->getProjects();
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
        return config('escode.agent.modes');
    }
}

<?php

namespace App\Services;

use App\Models\PreferredModel;
use Illuminate\Database\Eloquent\Collection;

class AgentService
{
    /** @return Collection<int, PreferredModel> */
    public function getPreferredModels(): Collection
    {
        return PreferredModel::query()->orderBy('id')->get();
    }

    public function getModes(): array
    {
        return config('escode.agent.modes');
    }
}

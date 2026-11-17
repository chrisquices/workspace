<?php

namespace App\Services;

use App\Models\Generation;
use Illuminate\Database\Eloquent\Collection;

class GenerationService
{
    /** @return Collection<int, Generation> */
    public function getGenerations(int $userId, ?string $search = null, string $sortBy = 'created_at', string $sortDirection = 'desc'): Collection
    {
        $generations = Generation::query()->where('user_id', $userId);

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

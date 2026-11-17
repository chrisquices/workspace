<?php

namespace App\Services;

use App\Models\Generation;
use Illuminate\Pagination\LengthAwarePaginator;

class GenerationService
{
    /** @return LengthAwarePaginator<int, Generation> */
    public function getGenerations(int $userId, int $page): LengthAwarePaginator
    {
        return Generation::query()
            ->where('user_id', $userId)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(perPage: 24, page: $page);
    }
}

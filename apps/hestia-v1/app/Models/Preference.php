<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Preference extends Model
{
    protected $table = 'preferences';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'index_banned_keywords' => 'array',
            'index_favorite_keywords' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

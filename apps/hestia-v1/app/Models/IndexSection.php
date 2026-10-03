<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class IndexSection extends Model
{
    protected $table = 'index_sections';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'urls' => 'array',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(IndexSectionItem::class, 'index_section_id');
    }
}

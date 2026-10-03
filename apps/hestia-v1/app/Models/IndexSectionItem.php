<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class IndexSectionItem extends Model
{
    use SoftDeletes;

    protected $table = 'index_section_items';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'is_favorite' => 'boolean',
            'is_archived' => 'boolean',
        ];
    }

    public function indexSection(): BelongsTo
    {
        return $this->belongsTo(IndexSection::class);
    }
}

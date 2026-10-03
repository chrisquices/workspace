<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $category_id
 * @property string $uid
 * @property string $title
 * @property string $title_normalized
 * @property string $url
 * @property array $metadata
 * @property bool $is_favorite
 * @property bool $is_archived
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read Category $category
 */
class IndexItem extends Model
{
    use SoftDeletes;

    protected $table = 'index_items';

    protected $guarded = ['id'];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'is_favorite' => 'boolean',
            'is_archived' => 'boolean',
        ];
    }
}

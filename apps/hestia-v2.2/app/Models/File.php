<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $uid
 * @property int $category_id
 * @property int|null $parent_id
 * @property string $name
 * @property string $slug
 * @property string|null $extension
 * @property string $path
 * @property string|null $mime_type
 * @property int $size
 * @property array|null $metadata
 * @property bool $is_folder
 * @property bool $is_favorite
 * @property bool $allow_thumb_regeneration
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read Category $category
 * @property-read File|null $parent
 * @property-read Collection<int, File> $children
 */
class File extends Model
{
    use SoftDeletes;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'is_folder' => 'boolean',
            'is_favorite' => 'boolean',
            'allow_thumb_regeneration' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(File::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(File::class, 'parent_id');
    }
}

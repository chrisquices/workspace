<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $uid
 * @property int $category_id
 * @property string $type
 * @property string $status
 * @property string $prompt
 * @property string|null $model
 * @property string|null $resolution
 * @property int|null $n
 * @property int|null $duration
 * @property string|null $provider_generation_id
 * @property string|null $result_url
 * @property string|null $result_content
 * @property array|null $result_metadata
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Category $category
 * @property-read Collection<int, XAiGenerationFile> $files
 */
class XAiGeneration extends Model
{
    protected $table = 'xai_generations';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'result_metadata' => 'array',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function files(): HasMany
    {
        return $this->hasMany(XAiGenerationFile::class, 'generation_id')->orderBy('order');
    }
}

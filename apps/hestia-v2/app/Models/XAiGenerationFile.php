<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $generation_id
 * @property string $type
 * @property int $file_id
 * @property int|null $order
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read XAiGeneration $generation
 * @property-read File $file
 */
class XAiGenerationFile extends Model
{
    protected $table = 'xai_generation_files';

    protected $guarded = ['id'];

    public function generation(): BelongsTo
    {
        return $this->belongsTo(XAiGeneration::class, 'generation_id');
    }

    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class);
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $category_id
 * @property string $uid
 * @property string|null $full_name
 * @property string|null $origin
 * @property array|null $emails
 * @property array|null $phone_numbers
 * @property array|null $socials
 * @property string|null $birth_date
 * @property string|null $notes
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Category $category
 */
class Contact extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'emails' => 'array',
        'phone_numbers' => 'array',
        'socials' => 'array',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }
}

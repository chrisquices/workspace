<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Zone extends Model
{
    protected $table = 'zones';

    protected $guarded = ['id'];

    protected $fillable = ['uid', 'user_id', 'name', 'document', 'settings'];

    protected $hidden = [];

    protected $casts = [
        'document' => 'array',
        'settings' => 'array',
    ];

    /** @return HasMany<ZoneShape, $this> */
    public function shapes(): HasMany
    {
        return $this->hasMany(ZoneShape::class);
    }
}

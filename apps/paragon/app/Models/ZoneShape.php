<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ZoneShape extends Model
{
    protected $table = 'zone_shapes';

    protected $guarded = ['id'];

    protected $fillable = ['zone_id', 'shape_uid', 'description'];

    protected $hidden = [];

    protected $casts = [];

    /** @return BelongsTo<Zone, $this> */
    public function zone(): BelongsTo
    {
        return $this->belongsTo(Zone::class);
    }
}

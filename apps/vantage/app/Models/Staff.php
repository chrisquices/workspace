<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Staff extends Model
{
    protected $table = 'staffs';

    protected $guarded = ['id'];

    protected $fillable = ['uid', 'name', 'last_name', 'status', 'user_id'];

    protected $hidden = [];

    protected $casts = [];

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

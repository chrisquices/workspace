<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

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
}

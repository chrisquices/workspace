<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Preference extends Model
{
    protected $table = 'preferences';

    protected $guarded = ['id'];

    protected $fillable = ['user_id', 'overworld_camera'];

    protected $hidden = [];

    protected $casts = [
        'overworld_camera' => 'array',
    ];
}

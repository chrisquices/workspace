<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Preference extends Model
{
    protected $table = 'preferences';

    protected $guarded = ['id'];

    protected $fillable = ['user_id', 'overworld_camera', 'overworld_show_labels', 'overworld_show_group_labels', 'overworld_show_measurements'];

    protected $hidden = [];

    protected $casts = [
        'overworld_camera' => 'array',
        'overworld_show_labels' => 'boolean',
        'overworld_show_group_labels' => 'boolean',
        'overworld_show_measurements' => 'boolean',
    ];
}

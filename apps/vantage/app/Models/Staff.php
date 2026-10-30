<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Staff extends Model
{
    protected $table = 'staffs';

    protected $guarded = ['id'];

    protected $fillable = ['uid', 'name', 'last_name', 'status'];

    protected $hidden = [];

    protected $casts = [];
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Tag extends Model
{
    protected $table = 'tags';

    public $timestamps = false;

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [];
}

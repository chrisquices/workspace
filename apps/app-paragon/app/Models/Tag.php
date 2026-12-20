<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** @property-read string $category Category selected from the tag group on file relationships. */
class Tag extends Model
{
    protected $table = 'tags';

    public $timestamps = false;

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [];
}

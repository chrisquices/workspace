<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PreferredModel extends Model
{
    protected $table = 'preferred_models';

    protected $guarded = ['id'];

    protected $fillable = ['provider_id', 'model_id', 'name'];

    protected $hidden = [];

    protected $casts = [];
}

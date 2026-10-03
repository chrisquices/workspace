<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MarketDate extends Model
{
    protected $table = 'market_dates';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'date' => 'date:Y-m-d',
    ];
}

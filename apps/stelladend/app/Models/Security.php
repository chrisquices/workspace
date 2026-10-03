<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Security extends Model
{
    protected $table = 'securities';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'exchange_id' => 'integer',
        'dividend_payout_frequency' => 'integer',
        'is_active' => 'boolean',
        'listed_at' => 'date:Y-m-d',
        'first_traded_at' => 'date:Y-m-d',
        'last_traded_at' => 'date:Y-m-d',
    ];

    public function latestMarketQuote(): HasOne
    {
        return $this->hasOne(LatestMarketQuote::class);
    }
}

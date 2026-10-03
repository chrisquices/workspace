<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LatestMarketQuote extends Model
{
    protected $table = 'latest_market_quotes';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'close' => 'decimal:5',
        'security_id' => 'integer',
        'open' => 'decimal:5',
        'high' => 'decimal:5',
        'low' => 'decimal:5',
        'volume' => 'decimal:5',
        'trades' => 'decimal:5',
        'change_in_dollar' => 'decimal:5',
        'change_in_percentage' => 'decimal:5',
        'date' => 'date:Y-m-d',
    ];

    public function security(): BelongsTo
    {
        return $this->belongsTo(Security::class);
    }
}

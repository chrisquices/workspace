<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DividendReceived extends Model
{
    protected $table = 'dividends_received';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'portfolio_id' => 'integer',
        'security_id' => 'integer',
        'dividend_id' => 'integer',
        'shares' => 'decimal:5',
        'dividend_amount' => 'decimal:5',
        'total' => 'decimal:5',
        'date' => 'date:Y-m-d',
    ];

    public function portfolio(): BelongsTo
    {
        return $this->belongsTo(Portfolio::class);
    }

    public function security(): BelongsTo
    {
        return $this->belongsTo(Security::class);
    }

    public function dividend(): BelongsTo
    {
        return $this->belongsTo(Dividend::class);
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PortfolioHolding extends Model
{
    protected $table = 'portfolio_holdings';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'current_shares_owned' => 'decimal:5',
        'current_average_price' => 'decimal:5',
        'current_cost_basis' => 'decimal:5',
        'portfolio_id' => 'integer',
        'security_id' => 'integer',
    ];

    public function portfolio(): BelongsTo
    {
        return $this->belongsTo(Portfolio::class);
    }

    /** @return BelongsTo<Security, $this> */
    public function security(): BelongsTo
    {
        return $this->belongsTo(Security::class);
    }
}

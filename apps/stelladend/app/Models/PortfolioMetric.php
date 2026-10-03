<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PortfolioMetric extends Model
{
    protected $table = 'portfolio_metrics';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'portfolio_id' => 'integer',
        'current_cash_available' => 'decimal:5',
        'current_market_value' => 'decimal:5',
        'current_total_value' => 'decimal:5',
        'current_gain_loss_in_dollar' => 'decimal:5',
        'current_gain_loss_in_percentage' => 'decimal:5',
        'current_holdings_count' => 'integer',
        'current_dividend_yield' => 'decimal:5',
        'current_monthly_income' => 'decimal:5',
        'current_annual_income' => 'decimal:5',
    ];

    public function portfolio(): BelongsTo
    {
        return $this->belongsTo(Portfolio::class);
    }
}

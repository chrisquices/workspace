<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Transaction extends Model
{
    protected $table = 'transactions';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'portfolio_id' => 'integer',
        'security_id' => 'integer',
        'batch' => 'integer',
        'order' => 'integer',
        'true_order' => 'integer',
        'current_shares_at_this_point_in_time' => 'decimal:5',
        'shares' => 'decimal:5',
        'price' => 'decimal:5',
        'fees_and_commissions' => 'decimal:5',
        'total' => 'decimal:5',
        'trade_value' => 'decimal:5',
        'gain_loss_in_dollar' => 'decimal:5',
        'gain_loss_in_percentage' => 'decimal:2',
        'is_imported' => 'boolean',
        'has_exited' => 'boolean',
        'has_entered' => 'boolean',
        'trade_date' => 'date:Y-m-d',
    ];

    public function portfolio(): BelongsTo
    {
        return $this->belongsTo(Portfolio::class);
    }

    public function security(): BelongsTo
    {
        return $this->belongsTo(Security::class);
    }
}

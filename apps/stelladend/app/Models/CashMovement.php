<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CashMovement extends Model
{
    protected $table = 'cash_movements';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'portfolio_id' => 'integer',
        'transaction_id' => 'integer',
        'dividend_received_id' => 'integer',
        'amount' => 'decimal:5',
        'date' => 'date:Y-m-d',
        'is_imported' => 'boolean',
    ];

    public function portfolio(): BelongsTo
    {
        return $this->belongsTo(Portfolio::class);
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class);
    }

    public function dividendReceived(): BelongsTo
    {
        return $this->belongsTo(DividendReceived::class);
    }
}

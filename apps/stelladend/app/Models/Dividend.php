<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Dividend extends Model
{
    protected $table = 'dividends';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'security_id' => 'integer',
        'declaration_date' => 'date:Y-m-d',
        'ex_dividend_date' => 'date:Y-m-d',
        'record_date' => 'date:Y-m-d',
        'payment_date' => 'date:Y-m-d',
        'amount' => 'decimal:5',
    ];

    public function security(): BelongsTo
    {
        return $this->belongsTo(Security::class);
    }
}

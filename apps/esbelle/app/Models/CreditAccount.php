<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $user_id
 * @property string $balance
 * @property string $reserved_amount
 */
class CreditAccount extends Model
{
    protected $table = 'credit_accounts';

    protected $guarded = ['id'];

    protected $fillable = ['user_id', 'balance', 'reserved_amount'];

    protected $hidden = [];

    protected $casts = [
        'user_id' => 'integer',
        'balance' => 'decimal:12',
        'reserved_amount' => 'decimal:12',
    ];

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $user_id
 * @property int $generation_id
 * @property string $amount
 * @property string $status
 */
class GenerationReservation extends Model
{
    protected $table = 'generation_reservations';

    protected $guarded = ['id'];

    protected $fillable = ['user_id', 'generation_id', 'amount', 'status', 'settled_at'];

    protected $hidden = [];

    protected $casts = [
        'user_id' => 'integer',
        'generation_id' => 'integer',
        'amount' => 'decimal:12',
        'settled_at' => 'datetime',
    ];

    /** @return BelongsTo<Generation, $this> */
    public function generation(): BelongsTo
    {
        return $this->belongsTo(Generation::class);
    }

    /** @return BelongsTo<CreditAccount, $this> */
    public function creditAccount(): BelongsTo
    {
        return $this->belongsTo(CreditAccount::class, 'user_id', 'user_id');
    }
}

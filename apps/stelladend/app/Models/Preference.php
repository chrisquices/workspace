<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Preference extends Model
{
    protected $table = 'preferences';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'user_id' => 'integer',
        'is_ex_dividend_reminder_notification_enabled' => 'boolean',
        'is_payment_reminder_notification_enabled' => 'boolean',
        'is_dividend_raise_notification_enabled' => 'boolean',
        'has_been_welcomed' => 'boolean',
    ];
}

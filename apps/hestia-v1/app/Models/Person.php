<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Person extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'emails' => 'array',
        'phone_numbers' => 'array',
        'socials' => 'array',
    ];
}

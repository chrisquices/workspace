<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PinnedConversation extends Model
{
    protected $table = 'pinned_conversations';

    protected $guarded = ['id'];

    protected $fillable = ['conversation_id'];

    protected $hidden = [];

    protected $casts = [];
}

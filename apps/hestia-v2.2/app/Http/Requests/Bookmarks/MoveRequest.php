<?php

namespace App\Http\Requests\Bookmarks;

use Illuminate\Foundation\Http\FormRequest;

class MoveRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'bookmarkUid' => ['required', 'string', 'exists:bookmarks,uid'],
            'targetUid' => ['nullable', 'string'],
        ];
    }
}

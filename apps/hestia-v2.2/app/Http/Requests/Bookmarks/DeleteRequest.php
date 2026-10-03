<?php

namespace App\Http\Requests\Bookmarks;

use Illuminate\Foundation\Http\FormRequest;

class DeleteRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'bookmarkUid' => ['required', 'exists:bookmarks,uid'],
        ];
    }
}

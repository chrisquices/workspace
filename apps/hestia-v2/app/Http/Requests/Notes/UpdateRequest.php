<?php

namespace App\Http\Requests\Notes;

use Illuminate\Foundation\Http\FormRequest;

class UpdateRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'noteUid' => ['required', 'string', 'exists:notes,uid'],
            'title' => ['required', 'string'],
            'content' => ['nullable'],
        ];
    }
}

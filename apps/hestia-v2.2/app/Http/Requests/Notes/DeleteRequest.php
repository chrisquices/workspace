<?php

namespace App\Http\Requests\Notes;

use Illuminate\Foundation\Http\FormRequest;

class DeleteRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'noteUid' => ['required', 'string', 'exists:notes,uid'],
        ];
    }
}

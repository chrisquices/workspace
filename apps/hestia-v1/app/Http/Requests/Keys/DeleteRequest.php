<?php

namespace App\Http\Requests\Keys;

use Illuminate\Foundation\Http\FormRequest;

class DeleteRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'keyUid' => ['required', 'string', 'exists:keys,uid'],
        ];
    }
}

<?php

namespace App\Http\Requests\People;

use Illuminate\Foundation\Http\FormRequest;

class DeleteRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'personUid' => ['required', 'string', 'exists:people,uid'],
        ];
    }
}

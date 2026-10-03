<?php

namespace App\Http\Requests\Contacts;

use Illuminate\Foundation\Http\FormRequest;

class DeleteRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'contactUid' => ['required', 'string', 'exists:contacts,uid'],
        ];
    }
}

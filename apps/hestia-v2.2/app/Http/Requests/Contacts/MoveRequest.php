<?php

namespace App\Http\Requests\Contacts;

use Illuminate\Foundation\Http\FormRequest;

class MoveRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'contactUid' => ['required', 'string', 'exists:contacts,uid'],
            'targetCategoryUid' => ['required', 'string', 'exists:categories,uid'],
        ];
    }
}

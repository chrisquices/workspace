<?php

namespace App\Http\Requests\Contacts;

use Illuminate\Foundation\Http\FormRequest;

class UpdateRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'contactUid' => ['required', 'string', 'exists:contacts,uid'],
            'fullName' => ['required', 'string'],
            'emails' => ['nullable', 'array'],
            'phoneNumbers' => ['nullable', 'array'],
            'socials' => ['nullable', 'array'],
            'birthDate' => ['nullable', 'string'],
            'origin' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
            'photo' => ['nullable', 'file', 'image'],
        ];
    }
}

<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UpdateEmailRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $email = Str::lower($this->string('email')->toString());

        $this->merge([
            'email' => $email,
        ]);
    }

    public function rules(): array
    {
        return [
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($this->user())],
        ];
    }
}

<?php

namespace App\Http\Requests\Keys;

use Illuminate\Foundation\Http\FormRequest;

class UnlockRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'password' => ['required', 'string'],
        ];
    }
}

<?php

namespace App\Http\Requests\Categories;

use Illuminate\Foundation\Http\FormRequest;

class UpdateRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'name' => ['required', 'string'],
            'order' => ['nullable', 'integer'],
            'isDefault' => ['nullable', 'boolean'],
        ];
    }
}

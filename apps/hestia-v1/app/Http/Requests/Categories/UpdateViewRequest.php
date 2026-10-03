<?php

namespace App\Http\Requests\Categories;

use Illuminate\Foundation\Http\FormRequest;

class UpdateViewRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'view' => ['required', 'string', 'in:table,grid'],
        ];
    }
}

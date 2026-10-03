<?php

namespace App\Http\Requests\Categories;

use Illuminate\Foundation\Http\FormRequest;

class StoreRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'module' => ['required', 'string'],
            'name' => ['required', 'string'],
        ];
    }
}

<?php

namespace App\Http\Requests\Portfolios;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePortfolioRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'isDefault' => ['required', 'boolean'],
            'isPublic' => ['required', 'boolean'],
        ];
    }
}

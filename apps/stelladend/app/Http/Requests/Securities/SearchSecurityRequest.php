<?php

namespace App\Http\Requests\Securities;

use Illuminate\Foundation\Http\FormRequest;

class SearchSecurityRequest extends FormRequest
{
    public function rules(): array
    {
        return ['query' => ['required', 'string', 'max:255']];
    }
}

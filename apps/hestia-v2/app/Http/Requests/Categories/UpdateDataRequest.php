<?php

namespace App\Http\Requests\Categories;

use Illuminate\Foundation\Http\FormRequest;

class UpdateDataRequest extends FormRequest
{
    public function rules(): array
    {
        $rules = [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'key' => ['required', 'string', 'in:view,urls'],
        ];

        if ($this->input('key') === 'view') {
            $rules['value'] = ['required', 'string', 'in:list,grid'];
        }

        if ($this->input('key') === 'urls') {
            $rules['value'] = ['present', 'array'];
            $rules['value.*'] = ['string'];
        }

        return $rules;
    }
}

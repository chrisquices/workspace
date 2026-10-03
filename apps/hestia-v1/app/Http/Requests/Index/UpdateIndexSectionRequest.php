<?php

namespace App\Http\Requests\Index;

use Illuminate\Foundation\Http\FormRequest;

class UpdateIndexSectionRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'indexSectionUid' => ['required', 'string'],
            'urls' => ['nullable', 'string'],
        ];
    }
}

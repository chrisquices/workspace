<?php

namespace App\Http\Requests\XAi;

use Illuminate\Foundation\Http\FormRequest;

class EditImageRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'prompt' => ['required', 'string', 'max:2000'],
            'model' => ['nullable', 'string', 'in:grok-imagine-image,grok-imagine-image-pro'],
            'n' => ['nullable', 'integer', 'min:1', 'max:10'],
            'resolution' => ['nullable', 'string', 'in:1k,2k'],
            'image' => ['required', 'string'],
        ];
    }
}

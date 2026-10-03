<?php

namespace App\Http\Requests\XAi;

use Illuminate\Foundation\Http\FormRequest;

class GenerateVideoRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'prompt' => ['required', 'string', 'max:2000'],
            'model' => ['nullable', 'string'],
            'resolution' => ['nullable', 'string', 'in:480p,720p'],
            'duration' => ['nullable', 'integer', 'in:5,8,10'],
            'image' => ['nullable', 'string'],
        ];
    }
}

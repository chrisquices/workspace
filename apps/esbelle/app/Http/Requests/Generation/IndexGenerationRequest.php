<?php

namespace App\Http\Requests\Generation;

use Illuminate\Foundation\Http\FormRequest;

class IndexGenerationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'page' => ['sometimes', 'integer', 'min:1', 'max:1000000'],
        ];
    }
}

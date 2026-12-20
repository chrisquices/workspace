<?php

namespace App\Http\Requests\Files;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class IndexFileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            'spaceUid' => ['required', 'uuid'],
            'collectionUid' => ['required', 'uuid'],
            'parentUid' => ['nullable', 'uuid'],
        ];
    }
}

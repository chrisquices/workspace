<?php

namespace App\Http\Requests\File;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreFileRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $name = ['required', 'string', 'max:255'];
        $parentUid = ['nullable', 'uuid'];

        return [
            'name' => $name,
            'parentUid' => $parentUid,
        ];
    }
}

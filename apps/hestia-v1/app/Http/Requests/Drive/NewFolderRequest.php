<?php

namespace App\Http\Requests\Drive;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class NewFolderRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'parentFolderUid' => ['nullable', 'string', 'exists:files,uid'],
            'name' => ['required', 'string'],
        ];
    }
}

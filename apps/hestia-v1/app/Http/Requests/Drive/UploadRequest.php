<?php

namespace App\Http\Requests\Drive;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UploadRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'file' => ['required', 'file'],
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'targetFolderUid' => ['nullable', 'string', 'exists:files,uid'],
        ];
    }
}

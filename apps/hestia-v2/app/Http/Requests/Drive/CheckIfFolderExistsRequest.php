<?php

namespace App\Http\Requests\Drive;

use Illuminate\Foundation\Http\FormRequest;

class CheckIfFolderExistsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
            'parentFolderUid' => ['nullable', 'string'],
            'folderName' => ['required', 'string'],
        ];
    }
}

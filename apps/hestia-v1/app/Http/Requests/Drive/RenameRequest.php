<?php

namespace App\Http\Requests\Drive;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class RenameRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'driveItemUid' => ['required', 'string', 'exists:files,uid'],
            'newName' => ['required', 'string'],
        ];
    }
}

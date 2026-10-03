<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class UpdateThumbRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'fileUid' => ['required', 'string', 'exists:files,uid'],
            'newThumbFile' => ['required', 'file', 'image'],
        ];
    }
}

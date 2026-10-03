<?php

namespace App\Http\Requests\Drive;

use Illuminate\Foundation\Http\FormRequest;

class UpdateThumbRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'driveItemUid' => ['required', 'string', 'exists:files,uid'],
            'newThumbFile' => ['required', 'file', 'image'],
        ];
    }
}

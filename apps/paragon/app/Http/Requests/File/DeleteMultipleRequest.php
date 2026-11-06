<?php

namespace App\Http\Requests\File;

use Illuminate\Foundation\Http\FormRequest;

class DeleteMultipleRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'uids' => ['required', 'array', 'list', 'min:1'],
            'uids.*' => ['bail', 'required', 'string', 'uuid', 'distinct'],
        ];
    }
}

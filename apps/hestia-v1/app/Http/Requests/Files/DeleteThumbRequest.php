<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class
DeleteThumbRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'fileUid' => ['required', 'string', 'exists:files,uid'],
        ];
    }
}

<?php

namespace App\Http\Requests\Drive;

use Illuminate\Foundation\Http\FormRequest;

class DeleteThumbRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'driveItemUid' => ['required', 'string', 'exists:files,uid'],
        ];
    }
}

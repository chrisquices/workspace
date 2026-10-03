<?php

namespace App\Http\Requests\Downloads;

use Illuminate\Foundation\Http\FormRequest;

class RestartRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'downloadUid' => ['required', 'string', 'exists:downloads,uid'],
        ];
    }
}

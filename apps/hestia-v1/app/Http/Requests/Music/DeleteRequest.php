<?php

namespace App\Http\Requests\Music;

use Illuminate\Foundation\Http\FormRequest;

class DeleteRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'musicItemUid' => ['required', 'string', 'exists:files,uid'],
        ];
    }
}

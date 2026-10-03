<?php

namespace App\Http\Requests\Downloads;

use Illuminate\Foundation\Http\FormRequest;

class QueueRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'url' => ['required', 'string'],
            'format' => ['nullable', 'string', 'in:mp4,mp3,default'],
        ];
    }
}

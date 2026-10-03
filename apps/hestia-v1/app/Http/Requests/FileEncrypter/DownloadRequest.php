<?php

namespace App\Http\Requests\FileEncrypter;

use Illuminate\Foundation\Http\FormRequest;

class DownloadRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'filename' => ['required', 'string'],
        ];
    }
}

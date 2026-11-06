<?php

namespace App\Http\Requests\File;

use Illuminate\Foundation\Http\FormRequest;

class DownloadRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'format' => ['required', 'string', 'regex:/\A(?:original|[1-4]k-(?:source|png|jpg))\z/'],
        ];
    }
}

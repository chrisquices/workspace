<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class DownloadFileRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $format = ['required', 'string', 'regex:/\A(?:original|[1-4]k-(?:source|png|jpg))\z/'];

        return [
            'format' => $format,
        ];
    }
}

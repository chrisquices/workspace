<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Symfony\Component\Mime\MimeTypes;

class UploadRequest extends FormRequest
{
    public function rules(): array
    {
        $extensions = config('uploads.extensions');
        $maxSize = config('uploads.max_size') / 1024;
        $mimeTypes = [];

        foreach ($extensions as $extension) {
            foreach (MimeTypes::getDefault()->getMimeTypes($extension) as $mimeType) {
                $mimeTypes[] = $mimeType;
            }
        }

        return [
            'clientId' => ['bail', 'required', 'string', 'regex:/\A[0-9a-f]{32}\z/'],
            'file' => [
                'bail',
                'required',
                'file',
                'extensions:'.implode(',', $extensions),
                'mimetypes:'.implode(',', array_unique($mimeTypes)),
                'max:'.$maxSize,
            ],
        ];
    }

    public function messages(): array
    {
        $maxSize = config('uploads.max_size') / (1024 * 1024);

        return [
            'file.extensions' => 'This file extension is not supported.',
            'file.mimetypes' => 'This file type is not supported.',
            'file.max' => 'The file must be '.$maxSize.' MiB or smaller.',
        ];
    }
}

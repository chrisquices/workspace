<?php

namespace App\Http\Requests\Upload;

use Illuminate\Foundation\Http\FormRequest;
use Symfony\Component\Mime\MimeTypes;

class StoreUploadRequest extends FormRequest
{

    /** @return array<string, list<string>> */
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

        $parentUid = ['nullable', 'uuid'];
        $clientId = ['bail', 'required', 'string', 'regex:/\A[0-9a-f]{32}\z/'];
        $file = ['bail', 'required', 'file', 'extensions:'.implode(',', $extensions), 'mimetypes:'.implode(',', array_unique($mimeTypes)), 'max:'.$maxSize];

        return [
            'clientId' => $clientId,
            'parentUid' => $parentUid,
            'file' => $file,
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        $maxSize = config('uploads.max_size') / (1024 * 1024);

        $extensions = 'This file extension is not supported.';
        $mimeTypes = 'This file type is not supported.';
        $size = 'The file must be '.$maxSize.' MiB or smaller.';

        return [
            'file.extensions' => $extensions,
            'file.mimetypes' => $mimeTypes,
            'file.max' => $size,
        ];
    }
}

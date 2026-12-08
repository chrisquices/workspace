<?php

namespace App\Http\Requests\Uploads;

use Illuminate\Foundation\Http\FormRequest;
use Symfony\Component\Mime\MimeTypes;

class StoreUploadRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $extensions = array_merge(...array_values(config('paragon.supported_file_formats')));
        $maxSize = config('paragon.uploads.max_size') / 1024;
        $mimeTypes = [];

        foreach ($extensions as $extension) {
            foreach (MimeTypes::getDefault()->getMimeTypes($extension) as $mimeType) {
                $mimeTypes[] = $mimeType;
            }
        }

        $parentUid = ['nullable', 'uuid'];
        $folderPath = ['required_without:file', 'array', 'list', 'max:64'];
        $folderPathName = ['required', 'string', 'max:255', 'not_in:.,..', 'not_regex:~[\x00-\x1F\x7F/\\\\]~'];
        $clientId = ['bail', 'required', 'string', 'regex:/\A[0-9a-f]{32}\z/'];
        $file = ['bail', 'required_without:folderPath', 'nullable', 'file', 'extensions:'.implode(',', $extensions), 'mimetypes:'.implode(',', array_unique($mimeTypes)), 'max:'.$maxSize];

        $spaceUid = ['required', 'uuid'];
        $collectionUid = ['required', 'uuid'];

        return [
            'spaceUid' => $spaceUid,
            'collectionUid' => $collectionUid,
            'clientId' => $clientId,
            'parentUid' => $parentUid,
            'folderPath' => $folderPath,
            'folderPath.*' => $folderPathName,
            'file' => $file,
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        $maxSize = config('paragon.uploads.max_size') / (1024 * 1024);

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

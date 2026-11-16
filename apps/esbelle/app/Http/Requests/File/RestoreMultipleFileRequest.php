<?php

namespace App\Http\Requests\File;

use Illuminate\Foundation\Http\FormRequest;

class RestoreMultipleFileRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $uids = ['required', 'array', 'list', 'min:1'];
        $uidRules = ['bail', 'required', 'string', 'uuid', 'distinct'];

        return [
            'destinationFolderUid' => ['nullable', 'uuid'],
            'uids' => $uids,
            'uids.*' => $uidRules,
        ];
    }
}

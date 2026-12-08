<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class RestoreMultipleFileRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $uids = ['required', 'array', 'list', 'min:1'];
        $uidRules = ['bail', 'required', 'string', 'uuid', 'distinct'];

        $destinationFolderUid = ['nullable', 'uuid'];

        return [
            'destinationFolderUid' => $destinationFolderUid,
            'uids' => $uids,
            'uids.*' => $uidRules,
        ];
    }
}

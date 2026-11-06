<?php

namespace App\Http\Requests\File;

use Illuminate\Foundation\Http\FormRequest;

class MoveFileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $uids = ['required', 'array', 'list', 'min:1'];
        $uid = ['bail', 'required', 'string', 'uuid', 'distinct'];
        $destinationFolderUid = ['present', 'nullable', 'uuid'];

        return [
            'uids' => $uids,
            'uids.*' => $uid,
            'destinationFolderUid' => $destinationFolderUid,
        ];
    }
}

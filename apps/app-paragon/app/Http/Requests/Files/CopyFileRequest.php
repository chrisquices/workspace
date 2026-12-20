<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class CopyFileRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $uids = ['required', 'array', 'list', 'min:1'];
        $uid = ['bail', 'required', 'string', 'uuid', 'distinct'];
        $destinationFolderUid = ['present', 'nullable', 'uuid'];

        $sourceSpaceUid = ['required', 'uuid'];
        $destinationSpaceUid = ['required', 'uuid'];
        $destinationCollectionUid = ['required', 'uuid'];

        return [
            'sourceSpaceUid' => $sourceSpaceUid,
            'destinationSpaceUid' => $destinationSpaceUid,
            'destinationCollectionUid' => $destinationCollectionUid,
            'uids' => $uids,
            'uids.*' => $uid,
            'destinationFolderUid' => $destinationFolderUid,
        ];
    }
}

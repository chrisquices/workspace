<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class DownloadMultipleFileRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $uids = ['required', 'array', 'list', 'min:1'];
        $uid = ['bail', 'required', 'string', 'uuid', 'distinct'];

        return [
            'uids' => $uids,
            'uids.*' => $uid,
            'part' => ['required', 'integer', 'min:1'],
            'version' => ['nullable', 'string', 'size:64'],
        ];
    }
}

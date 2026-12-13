<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class DownloadMultipleFileRequest extends FormRequest
{
    /** @return array{uids: mixed} */
    public function validationData(): array
    {
        $uids = $this->post('uids');

        return ['uids' => is_string($uids) ? json_decode($uids) : $uids];
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $uids = ['required', 'array', 'list', 'min:1'];
        $uid = ['bail', 'required', 'string', 'uuid', 'distinct'];

        return [
            'uids' => $uids,
            'uids.*' => $uid,
        ];
    }
}

<?php

namespace App\Http\Requests\Collections;

use Illuminate\Foundation\Http\FormRequest;

class ReorderCollectionRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $uids = ['required', 'array', 'list', 'min:1'];
        $uidsItemRules = ['required', 'uuid', 'distinct'];

        return [
            'uids' => $uids,
            'uids.*' => $uidsItemRules,
        ];
    }
}

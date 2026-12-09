<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class AddTagsFileRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $tagIds = ['required', 'array', 'list', 'min:1'];
        $tagId = ['required', 'integer', 'min:1', 'distinct'];

        return [
            'tagIds' => $tagIds,
            'tagIds.*' => $tagId,
        ];
    }
}

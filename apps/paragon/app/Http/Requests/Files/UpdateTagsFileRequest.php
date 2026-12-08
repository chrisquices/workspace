<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class UpdateTagsFileRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $removedTags = ['required', 'array', 'list', 'min:1'];
        $removedTag = ['required', 'array:name,category'];
        $name = ['required', 'string'];
        $category = ['required', 'string', 'max:24'];

        return [
            'removedTags' => $removedTags,
            'removedTags.*' => $removedTag,
            'removedTags.*.name' => $name,
            'removedTags.*.category' => $category,
        ];
    }
}

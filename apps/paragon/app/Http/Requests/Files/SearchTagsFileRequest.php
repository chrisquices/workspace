<?php

namespace App\Http\Requests\Files;

use Illuminate\Foundation\Http\FormRequest;

class SearchTagsFileRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $search = ['nullable', 'string', 'max:255'];

        return [
            'search' => $search,
        ];
    }
}

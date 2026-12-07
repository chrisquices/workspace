<?php

namespace App\Http\Requests\File;

use Illuminate\Foundation\Http\FormRequest;

class RestoreFileRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'destinationFolderUid' => ['nullable', 'uuid'],
        ];
    }
}

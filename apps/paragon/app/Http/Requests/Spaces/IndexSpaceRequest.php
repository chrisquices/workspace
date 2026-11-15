<?php

namespace App\Http\Requests\Spaces;

use Illuminate\Foundation\Http\FormRequest;

class IndexSpaceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $folder = ['nullable', 'uuid'];
        $search = ['nullable', 'string', 'max:255'];
        $sortBy = ['sometimes', 'required', 'string', 'in:name,type,size,created_at'];
        $sortDirection = ['sometimes', 'required', 'string', 'in:asc,desc'];

        return [
            'collection' => ['nullable', 'uuid'],
            'folder' => $folder,
            'search' => $search,
            'sortBy' => $sortBy,
            'sortDirection' => $sortDirection,
            'types' => ['sometimes', 'array', 'list'],
            'types.*' => ['required', 'string', 'distinct', 'regex:/\A(?:folder|extension:[a-z0-9]+)\z/'],
        ];
    }
}

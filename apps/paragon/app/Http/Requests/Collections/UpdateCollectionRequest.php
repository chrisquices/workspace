<?php

namespace App\Http\Requests\Collections;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCollectionRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $name = ['required', 'string', 'max:255'];
        $icon = ['nullable', 'string', 'max:64', 'regex:/\A[A-Z][a-zA-Z0-9]*\z/'];

        if ($this->has('icon')) {
            array_unshift($name, 'sometimes');
        }

        return [
            'name' => $name,
            'icon' => $icon,
        ];
    }
}

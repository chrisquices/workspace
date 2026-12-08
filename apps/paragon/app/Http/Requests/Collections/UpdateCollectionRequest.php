<?php

namespace App\Http\Requests\Collections;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCollectionRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $name = ['required', 'string', 'max:255'];

        return [
            'name' => $name,
        ];
    }
}

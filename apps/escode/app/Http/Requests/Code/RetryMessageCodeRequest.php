<?php

namespace App\Http\Requests\Code;

use Illuminate\Foundation\Http\FormRequest;

class RetryMessageCodeRequest extends FormRequest
{

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        $id = ['required', 'string', 'regex:/^msg_[A-Za-z0-9-]+$/', 'max:255'];

        return [
            'id' => $id,
        ];
    }
}

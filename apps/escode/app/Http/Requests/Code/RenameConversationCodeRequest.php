<?php

namespace App\Http\Requests\Code;

use Illuminate\Foundation\Http\FormRequest;

class RenameConversationCodeRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $title = ['required', 'string', 'max:255'];

        return ['title' => $title];
    }
}

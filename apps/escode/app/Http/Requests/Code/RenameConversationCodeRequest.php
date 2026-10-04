<?php

namespace App\Http\Requests\Code;

use App\Rules\OpenCodeConversationId;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class RenameConversationCodeRequest extends FormRequest
{

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        $data = parent::validationData();
        $data['conversationId'] = $this->route('conversationId');

        return $data;
    }

    /** @return array<string, list<string|ValidationRule>> */
    public function rules(): array
    {
        $conversationId = ['required', 'string', 'max:255', new OpenCodeConversationId];
        $title = ['required', 'string', 'max:255'];

        return [
            'conversationId' => $conversationId,
            'title' => $title,
        ];
    }
}

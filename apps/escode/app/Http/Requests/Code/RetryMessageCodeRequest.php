<?php

namespace App\Http\Requests\Code;

use App\Rules\OpenCodeConversationId;
use App\Rules\OpenCodeMessageId;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class RetryMessageCodeRequest extends FormRequest
{

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        $data = parent::validationData();
        $data['conversationId'] = $this->route('conversationId');
        $data['messageId'] = $this->route('messageId');

        return $data;
    }

    /**
     * @return array<string, list<string|ValidationRule>>
     */
    public function rules(): array
    {
        $conversationId = ['required', 'string', 'max:255', new OpenCodeConversationId];
        $messageId = ['required', 'string', 'max:255', new OpenCodeMessageId];
        $id = ['required', 'string', 'max:255', new OpenCodeMessageId];

        return [
            'conversationId' => $conversationId,
            'messageId' => $messageId,
            'id' => $id,
        ];
    }
}

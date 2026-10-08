<?php

namespace App\Http\Requests\Code;

use App\Rules\OpenCodeConversationId;
use App\Rules\OpenCodeMessageId;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class MessageAttachmentCodeRequest extends FormRequest
{

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        $data = parent::validationData();
        $data['conversationId'] = $this->route('conversationId');
        $data['messageId'] = $this->route('messageId');
        $data['fileIndex'] = $this->route('fileIndex');

        return $data;
    }

    /**
     * @return array<string, list<string|ValidationRule>>
     */
    public function rules(): array
    {
        $conversationId = ['required', 'string', 'max:255', new OpenCodeConversationId];
        $messageId = ['required', 'string', 'max:255', new OpenCodeMessageId];
        $fileIndex = ['required', 'integer', 'min:0'];

        return [
            'conversationId' => $conversationId,
            'messageId' => $messageId,
            'fileIndex' => $fileIndex,
        ];
    }
}

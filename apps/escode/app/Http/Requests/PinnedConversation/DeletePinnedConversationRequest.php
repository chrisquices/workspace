<?php

namespace App\Http\Requests\PinnedConversation;

use App\Rules\OpenCodeConversationId;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class DeletePinnedConversationRequest extends FormRequest
{

    /** @return array<string, list<string|ValidationRule>> */
    public function rules(): array
    {
        $conversationId = ['required', 'string', 'max:255', new OpenCodeConversationId];

        return [
            'conversationId' => $conversationId,
        ];
    }
}

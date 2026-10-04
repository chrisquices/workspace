<?php

namespace App\Http\Requests\PinnedConversation;

use Illuminate\Foundation\Http\FormRequest;

class DeletePinnedConversationRequest extends FormRequest
{

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $conversationId = ['required', 'string', 'max:255', 'regex:/^ses_[A-Za-z0-9]+$/'];

        return ['conversationId' => $conversationId];
    }
}

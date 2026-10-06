<?php

namespace App\Http\Requests\Code;

use App\Rules\OpenCodeConversationId;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class ReplyPermissionCodeRequest extends FormRequest
{

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        $data = parent::validationData();
        $data['conversationId'] = $this->route('conversationId');
        $data['permissionId'] = $this->route('permissionId');

        return $data;
    }

    /** @return array<string, list<string|ValidationRule>> */
    public function rules(): array
    {
        $conversationId = ['required', 'string', 'max:255', new OpenCodeConversationId];
        $permissionId = ['required', 'string', 'max:255', 'regex:/^per_[A-Za-z0-9_-]+$/'];
        $decision = ['required', 'string', 'in:once,reject'];

        return [
            'conversationId' => $conversationId,
            'permissionId' => $permissionId,
            'decision' => $decision,
        ];
    }
}

<?php

namespace App\Http\Requests\Code;

use App\Rules\OpenCodeConversationId;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class FormCodeRequest extends FormRequest
{

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        $data = parent::validationData();
        $data['conversationId'] = $this->route('conversationId');
        $data['formId'] = $this->route('formId');

        return $data;
    }

    /** @return array<string, list<string|ValidationRule|Closure>> */
    public function rules(): array
    {
        $conversationId = ['required', 'string', 'max:255', new OpenCodeConversationId];
        $formId = ['required', 'string', 'max:255', 'regex:/^frm_[A-Za-z0-9_-]+$/'];

        return [
            'conversationId' => $conversationId,
            'formId' => $formId,
        ];
    }
}

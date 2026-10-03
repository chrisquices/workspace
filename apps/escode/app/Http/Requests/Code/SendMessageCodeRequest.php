<?php

namespace App\Http\Requests\Code;

use Illuminate\Foundation\Http\FormRequest;

class SendMessageCodeRequest extends FormRequest
{

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        $projectId = [$this->route('conversationId') === null ? 'required' : 'nullable', 'string'];
        $id = ['required', 'string', 'regex:/^msg_[A-Za-z0-9-]+$/', 'max:255'];
        $text = ['required', 'string'];
        $model = ['required', 'array:id,providerID,variant'];
        $modelId = ['required', 'string'];
        $modelProviderID = ['required', 'string'];
        $modelVariant = ['sometimes', 'nullable', 'string'];

        return [
            'projectId' => $projectId,
            'id' => $id,
            'text' => $text,
            'model' => $model,
            'model.id' => $modelId,
            'model.providerID' => $modelProviderID,
            'model.variant' => $modelVariant,
        ];
    }
}

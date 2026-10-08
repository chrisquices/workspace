<?php

namespace App\Http\Requests\Agent;

use App\Rules\OpenCodeMessageId;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

class SendMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $attachments = config('escode.agent.composer.attachmentsAllowedExtensions');

        return [
            'conversationId' => ['nullable', 'string'],
            'projectId' => ['required_without:conversationId', 'nullable', 'string'],
            'id' => ['required', new OpenCodeMessageId],
            'text' => ['required_without:files', 'nullable', 'string'],
            'mode' => ['required', Rule::in(array_column(config('escode.agent.modes'), 'id'))],
            'model' => ['required', 'array:id,providerID,variant'],
            'model.id' => ['required', 'string'],
            'model.providerID' => ['required', 'string'],
            'model.variant' => ['nullable', 'string'],
            'files' => ['nullable', 'array', 'max:'.$attachments['maxFiles']],
            'files.*' => [
                'required',
                File::types($attachments['extensions'])
                    ->max($attachments['maxSize'] / 1024),
            ],
        ];
    }
}

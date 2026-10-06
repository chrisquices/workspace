<?php

namespace App\Http\Requests\Code;

use App\Rules\OpenCodeConversationId;
use App\Rules\OpenCodeMessageId;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SendMessageCodeRequest extends FormRequest
{

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        $data = parent::validationData();
        $data['conversationId'] = $this->route('conversationId');

        return $data;
    }

    /**
     * @return array<string, list<string|ValidationRule>>
     */
    public function rules(): array
    {
        $conversationId = ['nullable', 'string', 'max:255', new OpenCodeConversationId];
        $projectId = [$this->route('conversationId') === null ? 'required' : 'nullable', 'string'];
        $id = ['required', 'string', 'max:255', new OpenCodeMessageId];
        $text = ['required_without:files', 'nullable', 'string'];
        $attachments = config('escode.composer.code.attachmentsAllowedExtensions');
        $extensions = implode(',', $attachments['extensions']);
        $maxFiles = $attachments['multiple'] ? $attachments['maxFiles'] : 1;
        $files = ['sometimes', 'array', 'list', 'max:'.$maxFiles];
        $file = ['bail', 'required', 'file', 'extensions:'.$extensions, 'mimes:'.$extensions, 'max:'.($attachments['maxSize'] / 1024)];
        $model = ['required', 'array:id,providerID,variant'];
        $modelId = ['required', 'string'];
        $modelProviderID = ['required', 'string'];
        $modelVariant = ['sometimes', 'nullable', 'string'];
        $agent = ['sometimes', 'nullable', 'string', 'max:255'];

        return [
            'conversationId' => $conversationId,
            'projectId' => $projectId,
            'id' => $id,
            'text' => $text,
            'files' => $files,
            'files.*' => $file,
            'model' => $model,
            'model.id' => $modelId,
            'model.providerID' => $modelProviderID,
            'model.variant' => $modelVariant,
            'agent' => $agent,
        ];
    }

    /** @return list<Closure> */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $maxTotalSize = config('escode.composer.code.attachmentsAllowedExtensions.maxTotalSize');

                if ($maxTotalSize === null || $validator->errors()->isNotEmpty()) {
                    return;
                }

                $totalSize = 0;
                foreach ($this->file('files', []) as $file) {
                    $totalSize += $file->getSize();
                }

                if ($totalSize > $maxTotalSize) {
                    $validator->errors()->add('files', 'The attachments exceed the maximum total size.');
                }
            },
        ];
    }
}

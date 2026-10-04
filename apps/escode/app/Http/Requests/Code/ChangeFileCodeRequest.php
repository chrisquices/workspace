<?php

namespace App\Http\Requests\Code;

use App\Rules\OpenCodeConversationId;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class ChangeFileCodeRequest extends FormRequest
{

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        $data = parent::validationData();
        $data['conversationId'] = $this->route('conversationId');

        return $data;
    }

    protected function prepareForValidation(): void
    {

        // Preserve filenames with leading or trailing spaces after TrimStrings runs.
        if ($this->isJson()) {
            $body = json_decode($this->getContent(), true);

            if (is_array($body) && array_key_exists('path', $body)) {
                $this->merge([
                    'path' => $body['path'],
                ]);
            }
        }
    }

    /**
     * @return array<string, list<string|ValidationRule>>
     */
    public function rules(): array
    {
        $conversationId = ['required', 'string', 'max:255', new OpenCodeConversationId];
        $path = ['required', 'string', 'max:4096'];

        return [
            'conversationId' => $conversationId,
            'path' => $path,
        ];
    }
}

<?php

namespace App\Http\Requests\Code;

use Illuminate\Foundation\Http\FormRequest;

class ChangeFileCodeRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {

        // Preserve filenames with leading or trailing spaces after TrimStrings runs.
        if ($this->isJson()) {
            $body = json_decode($this->getContent(), true);

            if (is_array($body) && array_key_exists('path', $body)) {
                $this->merge(['path' => $body['path']]);
            }
        }
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        $path = ['required', 'string', 'max:4096'];

        return [
            'path' => $path,
        ];
    }
}

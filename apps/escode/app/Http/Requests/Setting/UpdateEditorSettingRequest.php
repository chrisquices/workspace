<?php

namespace App\Http\Requests\Setting;

use Illuminate\Foundation\Http\FormRequest;

class UpdateEditorSettingRequest extends FormRequest
{

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        $editor = ['required', 'string', 'in:phpstorm,vscode,cursor'];

        return [
            'editor' => $editor,
        ];
    }
}

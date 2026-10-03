<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateRequest extends FormRequest
{
    private const ALLOWED_KEYS = [
        'general' => ['theme'],
        'music' => ['default_volume', 'default_repeat', 'default_shuffle', 'default_speed', 'last_playing_song_uid'],
        'index' => ['banned_keywords', 'favorite_keywords'],
    ];

    public function rules(): array
    {
        return [
            'group' => ['required', 'string', Rule::in(array_keys(self::ALLOWED_KEYS))],
            'key' => ['required', 'string'],
            'value' => ['nullable'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $group = $this->input('group');
            $key = $this->input('key');

            if ($group && $key && ! in_array($key, self::ALLOWED_KEYS[$group] ?? [])) {
                $validator->errors()->add('key', 'The selected key is invalid for this group.');
            }
        });
    }
}

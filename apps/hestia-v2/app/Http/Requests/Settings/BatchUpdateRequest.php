<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BatchUpdateRequest extends FormRequest
{
    private const ALLOWED_KEYS = [
        'general' => ['theme'],
        'music' => ['default_volume', 'default_repeat', 'default_shuffle', 'default_speed', 'last_playing_song_uid'],
        'index' => ['banned_keywords', 'favorite_keywords'],
    ];

    public function rules(): array
    {
        return [
            'updates' => ['required', 'array', 'min:1'],
            'updates.*.group' => ['required', 'string', Rule::in(array_keys(self::ALLOWED_KEYS))],
            'updates.*.key' => ['required', 'string'],
            'updates.*.value' => ['nullable'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            foreach ($this->input('updates', []) as $index => $update) {
                $group = $update['group'] ?? null;
                $key = $update['key'] ?? null;

                if ($group && $key && ! in_array($key, self::ALLOWED_KEYS[$group] ?? [])) {
                    $validator->errors()->add("updates.{$index}.key", 'The selected key is invalid for this group.');
                }
            }
        });
    }
}

<?php

namespace App\Http\Requests\Music;

use Illuminate\Foundation\Http\FormRequest;

class AddToPlaylistRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'musicItemUid'      => ['required', 'string', 'exists:files,uid'],
            'targetPlaylistUid' => ['required', 'string', 'exists:categories,uid'],
        ];
    }
}

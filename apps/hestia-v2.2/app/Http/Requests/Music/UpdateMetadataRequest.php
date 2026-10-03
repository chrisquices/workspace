<?php

namespace App\Http\Requests\Music;

use Illuminate\Foundation\Http\FormRequest;

class UpdateMetadataRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'musicItemUid' => ['required', 'string', 'exists:files,uid'],
            'title' => ['nullable', 'string'],
            'artist' => ['nullable', 'string'],
            'album' => ['nullable', 'string'],
            'year' => ['nullable', 'string'],
            'trackNumber' => ['nullable', 'string'],
            'genre' => ['nullable', 'string'],
            'comment' => ['nullable', 'string'],
            'duration' => ['nullable', 'string'],
            'albumArt' => ['nullable', 'image'],
        ];
    }
}

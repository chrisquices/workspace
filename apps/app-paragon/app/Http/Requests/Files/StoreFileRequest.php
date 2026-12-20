<?php

namespace App\Http\Requests\Files;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreFileRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $name = ['required', 'string', 'max:255', 'not_in:.,..', 'not_regex:~[\x00-\x1F\x7F/\\\\]~'];
        $parentUid = ['nullable', 'uuid'];

        $spaceUid = ['required', 'uuid'];
        $collectionUid = ['required', 'uuid'];

        return [
            'spaceUid' => $spaceUid,
            'collectionUid' => $collectionUid,
            'name' => $name,
            'parentUid' => $parentUid,
        ];
    }
}

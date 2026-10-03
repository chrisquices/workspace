<?php

namespace App\Http\Requests\People;

use Illuminate\Foundation\Http\FormRequest;

class MoveRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'personUid' => ['required', 'string', 'exists:people,uid'],
            'targetCategoryUid' => ['required', 'string', 'exists:categories,uid'],
        ];
    }
}

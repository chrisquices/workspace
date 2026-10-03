<?php

namespace App\Http\Requests\Index;

use Illuminate\Foundation\Http\FormRequest;

class DeleteIndexItemRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'indexItemUid' => ['required', 'string', 'exists:index_items,uid'],
        ];
    }
}

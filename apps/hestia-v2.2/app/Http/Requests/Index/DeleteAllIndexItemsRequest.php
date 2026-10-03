<?php

namespace App\Http\Requests\Index;

use Illuminate\Foundation\Http\FormRequest;

class DeleteAllIndexItemsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'categoryUid' => ['required', 'string', 'exists:categories,uid'],
        ];
    }
}

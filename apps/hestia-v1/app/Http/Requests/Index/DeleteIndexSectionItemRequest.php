<?php

namespace App\Http\Requests\Index;

use Illuminate\Foundation\Http\FormRequest;

class DeleteIndexSectionItemRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'indexSectionItemUid' => ['required', 'string', 'exists:index_section_items,uid'],
        ];
    }
}

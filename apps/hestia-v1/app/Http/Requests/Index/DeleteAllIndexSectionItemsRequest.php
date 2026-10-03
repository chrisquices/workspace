<?php

namespace App\Http\Requests\Index;

use Illuminate\Foundation\Http\FormRequest;

class DeleteAllIndexSectionItemsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'indexSectionUid' => ['required', 'string', 'exists:index_sections,uid'],
        ];
    }
}

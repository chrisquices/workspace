<?php

namespace App\Http\Requests\Code;

use Illuminate\Foundation\Http\FormRequest;

class IndexCodeRequest extends FormRequest
{

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        $cursor = ['nullable', 'string', 'max:4096'];
        $limit = ['nullable', 'integer', 'min:1', 'max:100'];

        return [
            'cursor' => $cursor,
            'limit' => $limit,
        ];
    }
}

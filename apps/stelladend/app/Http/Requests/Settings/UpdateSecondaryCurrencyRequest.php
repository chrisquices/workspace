<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSecondaryCurrencyRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'secondaryCurrencyCode' => ['present', 'nullable', 'string', Rule::in(array_keys(config('currencies'))), Rule::notIn(['USD'])],
        ];
    }
}

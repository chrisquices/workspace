<?php

namespace App\Http\Requests\Categories;

use App\Enums\Module;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Enum;

class StoreRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'module' => ['required', 'string', new Enum(Module::class)],
            'name' => ['required', 'string'],
        ];
    }
}

<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;

class UpdateThemeRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'theme' => ['required', 'in:harmonia,harmonia-noir,selene,selene-noir,theia,theia-noir,asteria,asteria-noir'],
        ];
    }
}

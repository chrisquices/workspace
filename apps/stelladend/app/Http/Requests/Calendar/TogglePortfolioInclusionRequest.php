<?php

namespace App\Http\Requests\Calendar;

use Illuminate\Foundation\Http\FormRequest;

class TogglePortfolioInclusionRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'portfolioUid' => ['bail', 'required', 'uuid', 'exists:portfolios,uid'],
        ];
    }
}

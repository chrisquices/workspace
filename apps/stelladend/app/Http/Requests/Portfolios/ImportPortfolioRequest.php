<?php

namespace App\Http\Requests\Portfolios;

use Illuminate\Foundation\Http\FormRequest;

class ImportPortfolioRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'brokerage' => ['required', 'string', 'in:schwab'],
        ];
    }
}

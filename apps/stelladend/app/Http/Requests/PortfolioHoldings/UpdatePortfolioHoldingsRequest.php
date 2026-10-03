<?php

namespace App\Http\Requests\PortfolioHoldings;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePortfolioHoldingsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'holdings' => ['present', 'array'],
            'holdings.*.securityUid' => ['required', 'uuid', 'distinct', 'exists:securities,uid'],
            'holdings.*.shares' => ['required', 'numeric', 'gt:0'],
            'holdings.*.averagePrice' => ['required', 'numeric', 'min:0'],
        ];
    }
}

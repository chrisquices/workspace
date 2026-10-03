<?php

namespace App\Http\Requests\Portfolios;

use Illuminate\Foundation\Http\FormRequest;

class ShowPortfolioRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'sortBy' => ['nullable', 'string', 'in:percentageOfPortfolio,security.ticker,currentSharesOwned,currentMarketValue,currentDividendYield,currentMonthlyIncome,currentAnnualIncome'],
            'sortDirection' => ['nullable', 'string', 'in:asc,desc'],
        ];
    }
}

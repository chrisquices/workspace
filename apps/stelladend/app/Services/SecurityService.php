<?php

namespace App\Services;

use App\Models\Security;
use Illuminate\Database\Eloquent\Collection;

class SecurityService
{
    public function search(string $query): Collection
    {
        if ($query === '') {
            return new Collection;
        }

        $escapedQuery = addcslashes($query, '\\%_');

        return Security::query()
            ->select('securities.id', 'securities.uid', 'securities.name', 'securities.ticker', 'securities.color')
            ->with('latestMarketQuote:id,security_id,close')
            ->whereHas('latestMarketQuote')
            ->where('securities.ticker', 'ilike', "%{$escapedQuery}%")
            ->orderByRaw('
                CASE
                WHEN securities.ticker ilike ? THEN 0
                WHEN securities.ticker ilike ? THEN 1
                ELSE 2
                END, securities.ticker', [
                $escapedQuery,
                $escapedQuery.'%',
            ])
            ->limit(20)
            ->get();
    }
}

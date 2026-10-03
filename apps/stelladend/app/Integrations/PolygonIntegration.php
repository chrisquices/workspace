<?php

namespace App\Integrations;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

class PolygonIntegration
{
    private string $baseUrl = 'https://api.massive.com';

    private string $legacyBaseUrl = 'https://api.polygon.io';

    public function getAllTickers(?string $ticker = null, ?string $type = null, ?string $market = null, ?string $exchange = null, ?bool $active = null, ?int $limit = null, ?string $sort = null): array
    {

        // Ticker Type
        if ($type !== null && $type !== '' && ! $this->isTickerTypeSupported($type)) {
            return [];
        }

        // Query
        $query = [
            'ticker' => $ticker,
            'type' => $type,
            'market' => $market,
            'exchange' => $exchange,
            'active' => $active,
            'limit' => $limit,
            'sort' => $sort,
        ];

        // Request
        $response = $this->request("{$this->baseUrl}/v3/reference/tickers", $query);

        // Results
        $payload = $response->json();
        if (! is_array($payload)) {
            return [];
        }

        $tickerResults = $payload['results'] ?? [];
        if (! is_array($tickerResults)) {
            return [];
        }

        $tickers = $this->normalizeTickers($tickerResults);

        return $tickers;
    }

    public function getTickerTypes(?string $assetClass = null, ?string $locale = null): array
    {

        // Query
        $query = [
            'asset_class' => $assetClass,
            'locale' => $locale,
        ];

        // Request
        $response = $this->request("{$this->baseUrl}/v3/reference/tickers/types", $query);

        // Results
        $tickerTypes = $response->json('results', []);

        if (! is_array($tickerTypes)) {
            return [];
        }

        return $tickerTypes;
    }

    public function getExchanges(?string $assetClass = null, ?string $locale = null): array
    {

        // Query
        $query = [
            'asset_class' => $assetClass,
            'locale' => $locale,
        ];

        // Request
        $response = $this->request("{$this->baseUrl}/v3/reference/exchanges", $query);

        // Results
        $exchanges = $response->json('results', []);

        if (! is_array($exchanges)) {
            return [];
        }

        if ($exchanges !== [] && ! array_is_list($exchanges)) {
            $exchanges = [$exchanges];
        }

        return $exchanges;
    }

    public function getDividends(?string $ticker = null, ?string $exDividendDate = null, ?int $frequency = null, ?string $distributionType = null, ?int $limit = null, ?string $sort = null): array
    {

        // Query
        $query = [
            'ticker' => $ticker,
            'ex_dividend_date' => $exDividendDate,
            'frequency' => $frequency,
            'distribution_type' => $distributionType,
            'limit' => $limit,
            'sort' => $sort,
        ];

        // Request
        $response = $this->request("{$this->baseUrl}/stocks/v1/dividends", $query);

        // Results
        $dividends = $response->json('results', []);

        if (! is_array($dividends)) {
            return [];
        }

        return $dividends;
    }

    public function getGroupedMarketQuotes(string $date): array
    {

        // Query
        $query = [
            'adjusted' => true,
        ];

        // Request
        $response = $this->request("{$this->baseUrl}/v2/aggs/grouped/locale/us/market/stocks/{$date}", $query, filterQuery: false);

        // Results
        $marketQuotes = $response->json('results', []);

        if (! is_array($marketQuotes)) {
            return [];
        }

        return $marketQuotes;
    }

    public function getPreviousMarketQuote(string $ticker, bool $adjusted = true): array
    {

        // Query
        $query = [
            'adjusted' => $adjusted,
        ];

        // Request
        $response = $this->request("{$this->baseUrl}/v2/aggs/ticker/{$ticker}/prev", $query, filterQuery: false);

        // Results
        $marketQuote = $response->json('results.0', []);

        if (! is_array($marketQuote)) {
            return [];
        }

        return $marketQuote;
    }

    public function getCurrentMarketStatus(): array
    {

        // Query
        $query = [];

        // Request
        $response = $this->request("{$this->legacyBaseUrl}/v1/marketstatus/now", $query, filterQuery: false);
        $response->throw();

        // Results
        $marketStatus = $response->json();

        if (! is_array($marketStatus)) {
            return [];
        }

        return $marketStatus;
    }

    public function getGroupedFxRates(string $date): array
    {

        // Query
        $apiKey = config()->string('polygon.api_key');
        $query = [
            'adjusted' => 'true',
            'apiKey' => $apiKey,
        ];

        // Request
        $response = $this->request("{$this->legacyBaseUrl}/v2/aggs/grouped/locale/global/market/fx/{$date}", $query, filterQuery: false);

        // Results
        $fxRates = $response->json('results', []);

        if (! is_array($fxRates)) {
            return [];
        }

        return $fxRates;
    }

    private function request(string $url, array $query = [], bool $filterQuery = true): Response
    {
        $query += ['apiKey' => config('polygon.api_key')];

        if ($filterQuery) {
            $query = array_filter($query, function ($value): bool {
                return $value !== null && $value !== '';
            });
        }

        $response = Http::get($url, $query);

        return $response;
    }

    private function isTickerTypeSupported(string $type): bool
    {
        $tickerTypes = $this->getTickerTypes();

        foreach ($tickerTypes as $tickerType) {
            if (is_array($tickerType) && ($tickerType['code'] ?? null) === $type) {
                return true;
            }
        }

        return false;
    }

    private function normalizeTickers(array $tickerResults): array
    {
        $tickers = [];
        foreach ($tickerResults as $tickerResult) {
            if (! is_array($tickerResult)) {
                continue;
            }

            $ticker = $tickerResult['ticker'] ?? null;
            $name = $tickerResult['name'] ?? null;

            if (! is_string($ticker) || ! is_string($name)) {
                continue;
            }

            $type = $tickerResult['type'] ?? null;
            $normalizedType = is_string($type) ? $type : null;

            $market = $tickerResult['market'] ?? null;
            $normalizedMarket = is_string($market) ? $market : null;

            $active = $tickerResult['active'] ?? null;
            $normalizedActive = is_bool($active) ? $active : true;

            $primaryExchange = $tickerResult['primary_exchange'] ?? null;
            $normalizedPrimaryExchange = is_string($primaryExchange) ? $primaryExchange : null;

            $tickers[] = [
                'ticker' => $ticker,
                'name' => $name,
                'type' => $normalizedType,
                'market' => $normalizedMarket,
                'active' => $normalizedActive,
                'primary_exchange' => $normalizedPrimaryExchange,
            ];
        }

        return $tickers;
    }
}

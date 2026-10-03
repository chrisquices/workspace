<?php

namespace App\Http\Resources;

use App\Helpers\NumberHelper;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

class CalendarDayEventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $calendarDayEvent = $this->resource;

        // Type
        $type = $this->when(Arr::exists($calendarDayEvent, 'type'), $calendarDayEvent['type'] ?? null);

        // Currency
        $currency = $this->when(Arr::exists($calendarDayEvent, 'currency'), $calendarDayEvent['currency'] ?? null);

        // Ex-Dividend Date
        $exDividendDate = $this->when(Arr::exists($calendarDayEvent, 'ex_dividend_date'), function () use ($calendarDayEvent) {
            $exDividendDate = $calendarDayEvent['ex_dividend_date'];

            return $exDividendDate !== null ? Carbon::parse($exDividendDate)->toDateString() : null;
        });
        $daysUntilExDividendDate = $this->when(Arr::exists($calendarDayEvent, 'days_until_ex_dividend_date'), $calendarDayEvent['days_until_ex_dividend_date'] ?? null);

        // Payment Date
        $paymentDate = $this->when(Arr::exists($calendarDayEvent, 'payment_date'), function () use ($calendarDayEvent) {
            $paymentDate = $calendarDayEvent['payment_date'];

            return $paymentDate !== null ? Carbon::parse($paymentDate)->toDateString() : null;
        });
        $daysUntilPaymentDate = $this->when(Arr::exists($calendarDayEvent, 'days_until_payment_date'), $calendarDayEvent['days_until_payment_date'] ?? null);

        // Amount
        $amount = $this->when(Arr::exists($calendarDayEvent, 'amount'), $calendarDayEvent['amount'] ?? null);
        $amountFormatted = $this->when(Arr::exists($calendarDayEvent, 'amount'), function () use ($amount) {
            return $amount !== null ? NumberHelper::formatNumberToCurrency($amount) : null;
        });

        // Current Shares Owned
        $currentSharesOwned = $this->when(Arr::exists($calendarDayEvent, 'current_shares_owned'), $calendarDayEvent['current_shares_owned'] ?? null);
        $currentSharesOwnedFormatted = $this->when(Arr::exists($calendarDayEvent, 'current_shares_owned'), function () use ($currentSharesOwned) {
            return $currentSharesOwned !== null ? NumberHelper::formatNumberWithSeparators($currentSharesOwned) : null;
        });

        // Total Expected
        $totalExpected = $this->when(Arr::exists($calendarDayEvent, 'total_expected'), $calendarDayEvent['total_expected'] ?? null);
        $totalExpectedFormatted = $this->when(Arr::exists($calendarDayEvent, 'total_expected'), function () use ($totalExpected) {
            return $totalExpected !== null ? NumberHelper::formatNumberToCurrency($totalExpected) : null;
        });

        // Security
        $security = $this->when(Arr::exists($calendarDayEvent, 'security'), function () use ($calendarDayEvent) {
            return $calendarDayEvent['security'] !== null ? SecurityResource::make($calendarDayEvent['security']) : null;
        });

        // Secondary Currency
        $secondaryCurrency = null;
        $secondaryCurrencyData = $calendarDayEvent['secondary_currency'] ?? null;

        if (is_array($secondaryCurrencyData)) {

            // Code
            $secondaryCurrencyCode = $secondaryCurrencyData['currency']['code'] ?? null;

            // Amount
            $secondaryAmount = $this->when(Arr::exists($secondaryCurrencyData, 'amount'), $secondaryCurrencyData['amount'] ?? null);
            $secondaryAmountFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'amount') && $secondaryCurrencyCode !== null, function () use ($secondaryAmount, $secondaryCurrencyCode) {
                return $secondaryAmount !== null ? NumberHelper::formatNumberToCurrency($secondaryAmount, $secondaryCurrencyCode) : null;
            });

            // Total Expected
            $secondaryTotalExpected = $this->when(Arr::exists($secondaryCurrencyData, 'total_expected'), $secondaryCurrencyData['total_expected'] ?? null);
            $secondaryTotalExpectedFormatted = $this->when(Arr::exists($secondaryCurrencyData, 'total_expected') && $secondaryCurrencyCode !== null, function () use ($secondaryTotalExpected, $secondaryCurrencyCode) {
                return $secondaryTotalExpected !== null ? NumberHelper::formatNumberToCurrency($secondaryTotalExpected, $secondaryCurrencyCode) : null;
            });

            $secondaryCurrency = [

                // Amount
                'amount' => $secondaryAmount,
                'amountFormatted' => $secondaryAmountFormatted,

                // Total Expected
                'totalExpected' => $secondaryTotalExpected,
                'totalExpectedFormatted' => $secondaryTotalExpectedFormatted,
            ];
        }

        return [

            // Type
            'type' => $type,

            // Currency
            'currency' => $currency,

            // Ex-Dividend Date
            'exDividendDate' => $exDividendDate,
            'daysUntilExDividendDate' => $daysUntilExDividendDate,

            // Payment Date
            'paymentDate' => $paymentDate,
            'daysUntilPaymentDate' => $daysUntilPaymentDate,

            // Amount
            'amount' => $amount,
            'amountFormatted' => $amountFormatted,

            // Current Shares Owned
            'currentSharesOwned' => $currentSharesOwned,
            'currentSharesOwnedFormatted' => $currentSharesOwnedFormatted,

            // Total Expected
            'totalExpected' => $totalExpected,
            'totalExpectedFormatted' => $totalExpectedFormatted,

            // Security
            'security' => $security,

            // Secondary Currency
            'secondaryCurrency' => $secondaryCurrency,
        ];
    }
}

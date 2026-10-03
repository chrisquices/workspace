<?php

namespace App\Services;

use App\Helpers\CalendarHelper;
use App\Models\Dividend;
use App\Models\Portfolio;
use App\Models\PortfolioHolding;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Arr;
use InvalidArgumentException;
use UnexpectedValueException;

class CalendarService
{
    public function __construct(private readonly CurrencyService $currencyService) {}

    public function getDays(int $userId, string $period): array
    {
        $portfolioIdsIncludedInCalendar = Portfolio::query()
            ->where('user_id', $userId)
            ->where('is_included_in_calendar', true)
            ->pluck('id');

        $portfolioHoldingsFromIncludedPortfolios = PortfolioHolding::query()
            ->select('security_id', 'current_shares_owned')
            ->whereIn('portfolio_id', $portfolioIdsIncludedInCalendar)
            ->where('current_shares_owned', '>', 0)
            ->get();

        $securityIdsFromPortfolioHoldings = $portfolioHoldingsFromIncludedPortfolios
            ->pluck('security_id');

        $securityIdsIncludedInCalendar = $securityIdsFromPortfolioHoldings
            ->unique()
            ->values();

        $selectedMonth = Carbon::createFromFormat('!Y-m', $period);

        if ($selectedMonth === null) {
            throw new InvalidArgumentException('Invalid calendar period.');
        }

        $selectedMonthStart = $selectedMonth->copy()->startOfMonth();
        $selectedMonthEnd = $selectedMonth->copy()->endOfMonth();

        $dividends = Dividend::query()
            ->with('security:id,uid,ticker,name,color')
            ->select('security_id', 'ex_dividend_date', 'payment_date', 'amount', 'currency')
            ->whereIn('security_id', $securityIdsIncludedInCalendar)
            ->where(function ($query) use ($selectedMonthStart, $selectedMonthEnd) {
                $query
                    ->whereBetween('ex_dividend_date', [$selectedMonthStart, $selectedMonthEnd])
                    ->orWhereBetween('payment_date', [$selectedMonthStart, $selectedMonthEnd]);
            })
            ->get();

        $secondaryCurrency = $this->currencyService->getSecondaryCurrency($userId);
        $calendarDays = CalendarHelper::generateDays($period);
        $today = now()->startOfDay();

        foreach ($calendarDays as &$calendarDay) {
            if (! is_array($calendarDay)) {
                throw new UnexpectedValueException('Calendar day must be an array.');
            }

            $date = $calendarDay['date'];
            $isCurrentMonth = $calendarDay['is_current_month'];
            $calendarDate = Carbon::parse($date);
            $isWeekend = $calendarDate->isWeekend();

            $calendarDay['events'] = [];
            $calendarDay['total_payments'] = 0.0;

            if (! $isCurrentMonth || $isWeekend) {
                continue;
            }

            $events = [];

            $dividendsByEventType = [
                'ex' => $dividends->where('ex_dividend_date', $calendarDate)->values(),
                'pay' => $dividends->where('payment_date', $calendarDate)->values(),
            ];

            foreach ($dividendsByEventType as $type => $matchingDividends) {
                foreach ($matchingDividends as $dividend) {
                    $securityId = $dividend->security_id;
                    $security = $dividend->security;
                    $currency = $dividend->currency;

                    $exDividendDate = $dividend->ex_dividend_date;
                    $daysUntilExDividendDate = max($today->diffInDays(Carbon::parse($exDividendDate)->startOfDay(), false), 0);

                    $paymentDate = $dividend->payment_date;
                    $daysUntilPaymentDate = $paymentDate === null
                        ? null
                        : max($today->diffInDays(Carbon::parse($paymentDate)->startOfDay(), false), 0);

                    $amount = (float) $dividend->amount;

                    $currentSharesOwned = (float) $portfolioHoldingsFromIncludedPortfolios
                        ->where('security_id', $securityId)
                        ->sum('current_shares_owned');

                    $totalExpected = $amount * $currentSharesOwned;

                    // Secondary Currency
                    $secondaryCurrencyData = null;

                    if ($secondaryCurrency) {
                        $multiplier = Arr::float($secondaryCurrency, 'multiplier');
                        $secondaryAmount = (float) $amount * $multiplier;
                        $secondaryTotalExpected = (float) $totalExpected * $multiplier;

                        $secondaryCurrencyData = [
                            'currency' => $secondaryCurrency['currency'],
                            'amount' => $secondaryAmount,
                            'total_expected' => $secondaryTotalExpected,
                        ];
                    }

                    $events[] = [
                        'type' => $type,
                        'currency' => $currency,
                        'ex_dividend_date' => $exDividendDate,
                        'days_until_ex_dividend_date' => $daysUntilExDividendDate,
                        'payment_date' => $paymentDate,
                        'days_until_payment_date' => $daysUntilPaymentDate,
                        'amount' => $amount,
                        'current_shares_owned' => $currentSharesOwned,
                        'total_expected' => $totalExpected,
                        'secondary_currency' => $secondaryCurrencyData,
                        'security' => $security,
                    ];
                }
            }

            $calendarDay['events'] = $events;
            $calendarDay['total_payments'] = (float) collect($events)
                ->where('type', 'pay')
                ->sum('total_expected');
        }

        unset($calendarDay);

        return $calendarDays;
    }

    public function getPortfolios(int $userId): Collection
    {
        return Portfolio::query()
            ->select('uid', 'name', 'is_included_in_calendar')
            ->where('user_id', $userId)
            ->orderBy('name')
            ->get();
    }

    public function togglePortfolioInclusion(int $userId, string $portfolioUid): void
    {
        $portfolio = Portfolio::query()
            ->where('uid', $portfolioUid)
            ->where('user_id', $userId)
            ->firstOrFail();

        $portfolio->update([
            'is_included_in_calendar' => ! $portfolio->is_included_in_calendar,
        ]);
    }
}

<?php

namespace App\Helpers;

use Carbon\Carbon;
use DateTime;
use DateTimeImmutable;

class CalendarHelper
{
    public static function generatePeriods(): array
    {
        $now = Carbon::now()->startOfMonth();
        $start = $now->copy()->subMonths(12);
        $end = $now->copy()->addMonths(3);

        $periods = [];

        while ($start <= $end) {
            $period = $start->format('Y-m');

            $periods[] = [
                'year' => $start->format('Y'),
                'month' => $start->format('F'),
                'period' => $period,
                'isCurrentPeriod' => $period === $now->format('Y-m'),
            ];

            $start->addMonth();
        }

        return array_reverse($periods);
    }

    public static function generateDays(string $period): array
    {
        $now = (new DateTimeImmutable('first day of this month'))->setTime(0, 0);
        $min = $now->modify('-12 months');
        $max = $now->modify('+12 months');

        $requested = DateTimeImmutable::createFromFormat('!Y-m', $period) ?: $now;

        if ($requested < $min || $requested > $max) {
            $requested = $now;
        }

        $startOfMonth = new DateTime($requested->format('Y-m-01'));
        $targetMonth = (int) $startOfMonth->format('m');

        $dayOfWeek = (int) $startOfMonth->format('w');
        $startDate = clone $startOfMonth;
        $startDate->modify("-$dayOfWeek days");

        $calendarDays = [];
        $today = (new DateTime)->format('Y-m-d');

        for ($i = 0; $i < 42; $i++) {
            $currentDate = clone $startDate;
            $dateYmd = $currentDate->format('Y-m-d');

            $calendarDays[] = [
                'date' => $dateYmd,
                'day' => (int) $currentDate->format('j'),
                'is_current_month' => (int) $currentDate->format('m') === $targetMonth,
                'is_today' => $dateYmd === $today,
            ];

            $startDate->modify('+1 day');
        }

        return $calendarDays;
    }
}

<?php

namespace App\Http\Resources;

use App\Helpers\NumberHelper;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Arr;

class CalendarDayResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $calendarDay = $this->resource;

        // Date
        $date = $this->when(Arr::exists($calendarDay, 'date'), $calendarDay['date'] ?? null);
        $dateFormatted = $this->when(Arr::exists($calendarDay, 'date'), function () use ($date) {
            return $date === null ? null : Carbon::parse($date)->format('F j, Y');
        });

        // Day
        $day = $this->when(Arr::exists($calendarDay, 'day'), $calendarDay['day'] ?? null);

        // Is Current Month
        $isCurrentMonth = $this->when(Arr::exists($calendarDay, 'is_current_month'), $calendarDay['is_current_month'] ?? null);

        // Is Today
        $isToday = $this->when(Arr::exists($calendarDay, 'is_today'), $calendarDay['is_today'] ?? null);

        // Events
        $eventsRaw = $calendarDay['events'] ?? null;
        $events = $this->when(Arr::exists($calendarDay, 'events'), function () use ($eventsRaw) {
            return $eventsRaw === null ? null : CalendarDayEventResource::collection($eventsRaw);
        });

        // Total Payments
        $totalPayments = $this->when(Arr::exists($calendarDay, 'total_payments'), $calendarDay['total_payments'] ?? null);
        $totalPaymentsFormatted = $this->when(Arr::exists($calendarDay, 'total_payments'), function () use ($totalPayments) {
            return ($totalPayments > 0) ? '+'.NumberHelper::formatNumberToCurrency($totalPayments) : null;
        });

        return [

            // Date
            'date' => $date,
            'dateFormatted' => $dateFormatted,

            // Day
            'day' => $day,

            // Is Current Month
            'isCurrentMonth' => $isCurrentMonth,

            // Is Today
            'isToday' => $isToday,

            // Total Payments
            'totalPayments' => $totalPayments,
            'totalPaymentsFormatted' => $totalPaymentsFormatted,

            // Events
            'events' => $events,
        ];
    }
}

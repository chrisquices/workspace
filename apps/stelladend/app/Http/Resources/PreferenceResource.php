<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PreferenceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $preference = $this->resource;

        // Theme
        $theme = $this->whenHas('theme');

        // Is Ex Dividend Reminder Notification Enabled
        $isExDividendReminderNotificationEnabled = $this->whenHas('is_ex_dividend_reminder_notification_enabled', function ($isExDividendReminderNotificationEnabled): bool {
            return (bool) $isExDividendReminderNotificationEnabled;
        });

        // Is Payment Reminder Notification Enabled
        $isPaymentReminderNotificationEnabled = $this->whenHas('is_payment_reminder_notification_enabled', function ($isPaymentReminderNotificationEnabled): bool {
            return (bool) $isPaymentReminderNotificationEnabled;
        });

        // Is Dividend Raise Notification Enabled
        $isDividendRaiseNotificationEnabled = $this->whenHas('is_dividend_raise_notification_enabled', function ($isDividendRaiseNotificationEnabled): bool {
            return (bool) $isDividendRaiseNotificationEnabled;
        });

        // Has Been Welcomed
        $hasBeenWelcomed = $this->whenHas('has_been_welcomed', function ($hasBeenWelcomed): bool {
            return (bool) $hasBeenWelcomed;
        });

        // Secondary Currency
        $secondaryCurrency = $this->whenHas('secondary_currency_code', function ($secondaryCurrencyCode): ?array {
            return $secondaryCurrencyCode === null ? null : ['code' => $secondaryCurrencyCode];
        });

        return [

            // Theme
            'theme' => $theme,

            // Is Ex Dividend Reminder Notification Enabled
            'isExDividendReminderNotificationEnabled' => $isExDividendReminderNotificationEnabled,

            // Is Payment Reminder Notification Enabled
            'isPaymentReminderNotificationEnabled' => $isPaymentReminderNotificationEnabled,

            // Is Dividend Raise Notification Enabled
            'isDividendRaiseNotificationEnabled' => $isDividendRaiseNotificationEnabled,

            // Has Been Welcomed
            'hasBeenWelcomed' => $hasBeenWelcomed,

            // Secondary Currency
            'secondaryCurrency' => $secondaryCurrency,
        ];
    }
}

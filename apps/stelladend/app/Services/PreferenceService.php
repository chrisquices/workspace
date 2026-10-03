<?php

namespace App\Services;

use App\Models\Preference;
use App\Models\User;

class PreferenceService
{
    public function getPreferences(int $userId): Preference
    {
        return Preference::query()
            ->select('id', 'secondary_currency_code', 'theme', 'has_been_welcomed', 'is_ex_dividend_reminder_notification_enabled', 'is_payment_reminder_notification_enabled', 'is_dividend_raise_notification_enabled')
            ->where('user_id', $userId)
            ->firstOrFail();
    }

    public function update(int $userId, array $data): void
    {
        $preferences = User::findOrFail($userId)->preferences;

        $secondaryCurrencyCode = array_key_exists('secondaryCurrencyCode', $data)
            ? $data['secondaryCurrencyCode']
            : $preferences->getAttribute('secondary_currency_code');

        $theme = array_key_exists('theme', $data)
            ? $data['theme']
            : $preferences->theme;

        $isExDividendReminderNotificationEnabled = array_key_exists('isExDividendReminderNotificationEnabled', $data)
            ? $data['isExDividendReminderNotificationEnabled']
            : $preferences->is_ex_dividend_reminder_notification_enabled;

        $isPaymentReminderNotificationEnabled = array_key_exists('isPaymentReminderNotificationEnabled', $data)
            ? $data['isPaymentReminderNotificationEnabled']
            : $preferences->is_payment_reminder_notification_enabled;

        $isDividendRaiseNotificationEnabled = array_key_exists('isDividendRaiseNotificationEnabled', $data)
            ? $data['isDividendRaiseNotificationEnabled']
            : $preferences->is_dividend_raise_notification_enabled;

        $preferences->update([
            'secondary_currency_code' => $secondaryCurrencyCode,
            'theme' => $theme,
            'is_ex_dividend_reminder_notification_enabled' => $isExDividendReminderNotificationEnabled,
            'is_payment_reminder_notification_enabled' => $isPaymentReminderNotificationEnabled,
            'is_dividend_raise_notification_enabled' => $isDividendRaiseNotificationEnabled,
        ]);
    }
}

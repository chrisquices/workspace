<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;

class UpdateNotificationsRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'isExDividendReminderNotificationEnabled' => ['sometimes', 'boolean'],
            'isPaymentReminderNotificationEnabled' => ['sometimes', 'boolean'],
            'isDividendRaiseNotificationEnabled' => ['sometimes', 'boolean'],
        ];
    }
}

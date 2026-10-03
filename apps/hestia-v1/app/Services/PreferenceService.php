<?php

namespace App\Services;

use App\Models\Preference;

class PreferenceService
{
    public static function updatePreference(string $key, mixed $value): void
    {
        $user = auth()->user();

        Preference::where('user_id', $user->id)->update([$key => $value]);
    }
}

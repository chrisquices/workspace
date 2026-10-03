<?php

namespace App\Helpers;

use Illuminate\Support\Facades\Storage;

class SecurityHelper
{
    public static function generateLogoUrlFromTicker(string $ticker): ?string
    {
        $path = 'securities/'.$ticker.'.png';

        if (! Storage::disk('public')->exists($path)) {
            return null;
        }

        return Storage::disk('public')->url($path);
    }
}

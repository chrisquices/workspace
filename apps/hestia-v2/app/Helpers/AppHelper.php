<?php

namespace App\Helpers;

class AppHelper
{
    public static function isDemo(): bool
    {
        return app()->environment('demo');
    }
}

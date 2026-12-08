<?php

namespace App\Helpers;

use Illuminate\Support\Str;

class TagHelper
{
    public static function normalizeCode(string $label): string
    {
        return preg_replace('/\s+/u', '_', mb_strtolower(trim($label))) ?? '';
    }

    public static function formatName(string $code): string
    {
        $name = trim(str_replace('_', ' ', $code));

        return $name === '' ? $code : Str::title($name);
    }
}

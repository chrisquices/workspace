<?php

namespace App\Helpers;

class ColorHelper
{
    public static function generateRandomBrightColor(): string
    {

        // Generate three random numbers for RGB components
        $rgb = [rand(0, 255), rand(0, 255), rand(0, 255)];

        // Ensure at least one of the RGB components is high (greater than 200)
        if (max($rgb) < 200) {
            $rgb[array_rand($rgb)] = rand(200, 255);
        }

        // Convert each component to a hexadecimal string and return the concatenated result
        return '#'.sprintf('%02x%02x%02x', $rgb[0], $rgb[1], $rgb[2]);
    }
}

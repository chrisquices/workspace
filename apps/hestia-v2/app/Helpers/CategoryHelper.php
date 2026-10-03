<?php

namespace App\Helpers;

class CategoryHelper
{
    public static function selectCategoryFromArray(array $categories, string $uid, ?array $topLevel = null)
    {
        foreach ($categories as $category) {
            $current = $topLevel ?? $category;

            if ($category['uid'] === $uid) {
                return $current;
            }

            if (! empty($category['items'])) {
                $found = self::selectCategoryFromArray($category['items'], $uid, $current);
                if ($found !== null) {
                    return $found;
                }
            }
        }

        return null;
    }
}

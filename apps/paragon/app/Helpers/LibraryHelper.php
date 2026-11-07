<?php

namespace App\Helpers;

class LibraryHelper
{

    /**
     * @param  array<array-key, array{name: string, uid: string}>  $folderPath
     * @return list<array{title: string, href: string}>
     */
    public static function generateBreadcrumbs(array $folderPath): array
    {
        $breadcrumbs = [
            [
                'title' => 'Library',
                'href' => route('library.index'),
            ],
        ];

        foreach ($folderPath as $folder) {
            $breadcrumbs[] = [
                'title' => $folder['name'],
                'href' => route('library.index', [
                    'folder' => $folder['uid'],
                ]),
            ];
        }

        return $breadcrumbs;
    }
}
